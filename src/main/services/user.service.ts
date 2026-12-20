import type { RegisterResult } from "../../common/interface/auth-results.interface.js";
import type { User } from "../../common/interface/user.interface.js";
import { environment } from "../config/environment.js";
import type { SessionService } from "./session.service.js";

interface CreateUserRequest {
  name: string;
  email: string;
  password: string;
}

interface PaginatedUsersResponse {
  data: User[];
  total: number;
  page: number;
  limit: number;
}

const USERS_PAGE_SIZE = 100;

export class UserService {
  constructor(private readonly sessionService: SessionService) {}

  async findAll(): Promise<User[]> {
    const accessToken = this.sessionService.getAccessToken();

    if (!accessToken) {
      throw new Error("Não autenticado.");
    }

    const users: User[] = [];
    let page = 1;
    let total = 0;

    do {
      const url = new URL(`${environment.apiUrl}/users/chat`);
      url.searchParams.set("page", String(page));
      url.searchParams.set("limit", String(USERS_PAGE_SIZE));

      const response = await fetch(url, {
        method: "GET",

        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });

      if (!response.ok) {
        throw new Error("Erro ao buscar usuários.");
      }

      const result = (await response.json()) as PaginatedUsersResponse;

      if (result.data.length === 0 && users.length < result.total) {
        throw new Error("A paginação de usuários retornou uma página vazia.");
      }
      users.push(...result.data);
      total = result.total;
      page += 1;
    } while (users.length < total);

    return users;
  }

  async create(data: CreateUserRequest): Promise<RegisterResult> {
    const response = await fetch(`${environment.apiUrl}/users`, {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify(data),
    });

    if (!response.ok) {
      return {
        success: false,
        message:
          response.status === 409
            ? "Este e-mail já está cadastrado. Entre na sua conta ou recupere sua senha."
            : "Não foi possível criar a conta. Confira os dados e tente novamente.",
      };
    }

    return { success: true, userId: (await response.json()) as number };
  }
}
