import { afterEach, describe, expect, it, vi } from "vitest";
import type { SessionService } from "./session.service.js";
import { UserService } from "./user.service.js";

const createSessionService = (accessToken: string | null): SessionService =>
  ({
    getAccessToken: () => accessToken,
  }) as SessionService;

describe("UserService", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("informa de forma clara quando o e-mail já está cadastrado", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response(null, { status: 409 }))
    );
    const service = new UserService(createSessionService(null));
    await expect(
      service.create({
        name: "Pessoa",
        email: "pessoa@example.com",
        password: "senha segura",
      })
    ).resolves.toEqual({
      success: false,
      message:
        "Este e-mail já está cadastrado. Entre na sua conta ou recupere sua senha.",
    });
  });

  it("extrai os usuários da resposta paginada da API", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          data: [
            {
              id: 2,
              name: "Pedro",
              email: "pedro@example.com",
              isActive: true,
            },
          ],
          total: 1,
          page: 1,
          limit: 100,
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const service = new UserService(createSessionService("access-token"));

    await expect(service.findAll()).resolves.toEqual([
      {
        id: 2,
        name: "Pedro",
        email: "pedro@example.com",
        isActive: true,
      },
    ]);
    expect(fetchMock).toHaveBeenCalledWith(
      expect.objectContaining({
        pathname: expect.stringMatching(/\/users\/chat$/),
        search: "?page=1&limit=100",
      }),
      expect.objectContaining({
        headers: { Authorization: "Bearer access-token" },
      })
    );
  });

  it("busca todas as páginas quando o total excede o limite", async () => {
    const firstPage = Array.from({ length: 100 }, (_, index) => ({
      id: index + 1,
      name: `Usuário ${index + 1}`,
      email: `user${index + 1}@example.com`,
      isActive: true,
    }));
    const lastUser = {
      id: 101,
      name: "Usuário 101",
      email: "user101@example.com",
      isActive: true,
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: firstPage,
            total: 101,
            page: 1,
            limit: 100,
          }),
          { status: 200 }
        )
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            data: [lastUser],
            total: 101,
            page: 2,
            limit: 100,
          }),
          { status: 200 }
        )
      );
    vi.stubGlobal("fetch", fetchMock);

    const service = new UserService(createSessionService("access-token"));
    const users = await service.findAll();

    expect(users).toHaveLength(101);
    expect(users.at(-1)).toEqual(lastUser);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
