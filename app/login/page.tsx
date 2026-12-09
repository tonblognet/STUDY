import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Вход" };

export default function LoginPage() {
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Вход</h1>
        <AuthForm mode="login" />
        <div className="cluster auth__links">
          <Link href="/forgot-password">Забыли пароль?</Link>
          <Link href="/register">Создать аккаунт</Link>
          <Link href="/verify-email">Подтвердить почту</Link>
        </div>
      </section>
    </div>
  );
}
