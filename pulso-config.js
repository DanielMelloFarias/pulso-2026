/* PULSO · endereço da API do banco (Cloudflare, código em nuvem/). Não é segredo: quem protege os dados é a API.
   Nunca coloque aqui chave ou senha. */
window.PULSO_API = /^(localhost|127\.0\.0\.1)$/.test(location.hostname)
  ? "http://127.0.0.1:8787"
  : "https://pulso-api.transformetechcontato.workers.dev";
