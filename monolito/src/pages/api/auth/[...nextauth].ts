import NextAuth, { type AuthOptions } from "next-auth";
import CredentialsProvider from "next-auth/providers/credentials";
import { ACCESS_TOKEN_EXPIRED, isAccessTokenExpired } from "../../../auth/session";
import { activeIdentity, authenticate, permissions } from "../../../server/services/identity.service";

const sessionSeconds = 8 * 60 * 60;

export const authOptions: AuthOptions = {
  providers: [
    CredentialsProvider({
      name: "Credentials",
      credentials: {
        cpf: { label: "CPF", type: "text" },
        senha: { label: "Senha", type: "password" },
      },
      async authorize(credentials) {
        if (!credentials) return null;
        const account = await authenticate(credentials.cpf, credentials.senha);
        if (!account) return null;
        return {
          id: account.id,
          name: account.nome,
          username: account.cpf,
          accessToken: "",
          accessTokenExpiresAt: Date.now() + sessionSeconds * 1000,
          resource: await permissions(account.perfilId),
        };
      },
    }),
  ],
  session: { strategy: "jwt", maxAge: sessionSeconds },
  pages: { signIn: "/login" },
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.sub = user.id;
        token.name = user.name;
        token.username = user.username;
        token.accessTokenExpiresAt = user.accessTokenExpiresAt;
        token.resource = user.resource;
      }

      if (trigger === "update" && token.sub && !isAccessTokenExpired(token.accessTokenExpiresAt)) {
        try {
          const account = await activeIdentity(token.sub);
          if (!account) return { ...token, accessTokenExpiresAt: 0, resource: {} };
          token.name = account.nome;
          token.username = account.cpf;
          token.resource = await permissions(account.perfilId);
        } catch {
          // A API trata a indisponibilidade do banco nas próprias requisições.
        }
      }
      return token;
    },
    async session({ session, token }) {
      const expired = isAccessTokenExpired(token.accessTokenExpiresAt);
      session.user.name = token.name ?? "";
      session.user.username = token.username ?? "";
      session.user.resource = expired ? {} : token.resource ?? {};
      session.accessToken = "";
      session.accessTokenExpiresAt = token.accessTokenExpiresAt ?? 0;
      session.error = expired ? ACCESS_TOKEN_EXPIRED : undefined;
      return session;
    },
  },
};

export default NextAuth(authOptions);
