import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [Google],
  trustHost: true,
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 30 },
  callbacks: {
    // يُسمح بالدخول لأي بريد Google موثَّق حتى يستطيع إرسال طلب انضمام.
    // الصلاحيات لا تُمنح هنا، بل تُفحص عند كل طلب في lib/guard.js حسب حالة العضو.
    async signIn({ profile }) {
      return Boolean(profile?.email_verified);
    },
  },
});
