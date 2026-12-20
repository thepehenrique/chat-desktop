import { describe, expect, it } from "vitest";
import { escapeHtml } from "./escape-html.js";

describe("escapeHtml", () => {
  it("escapa caracteres que podem alterar o HTML", () => {
    expect(escapeHtml(`<img src="x" onerror='alert(1)'> & texto`)).toBe(
      "&lt;img src=&quot;x&quot; onerror=&#39;alert(1)&#39;&gt; &amp; texto"
    );
  });

  it("preserva texto comum", () => {
    expect(escapeHtml("Olá, Maria!")).toBe("Olá, Maria!");
  });
});
