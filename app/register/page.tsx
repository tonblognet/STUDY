import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Регистрация" };

export default function RegisterPage() {
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Регистрация</h1>
        <AuthForm mode="register" />
        <div className="cluster auth__links">
          <span>Уже есть аккаунт?</span>
          <Link href="/login">Войти</Link>
        </div>
      </section>
    </div>
  );
}
