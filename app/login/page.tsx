import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Вход" };

export default function LoginPage() {
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Вход</h1>
        <p className="page-head__lead">
          В кабинете хранятся избранное, сравнение, баллы ЕГЭ и трекер
          поступления. Они доступны с любого устройства.
        </p>
        <AuthForm mode="login" />
        <div className="cluster auth__links">
          <Link href="/forgot-password">Забыли пароль?</Link>
          <Link href="/register">Создать аккаунт</Link>
          <Link href="/verify-email">Повторить подтверждение email</Link>
        </div>
      </section>
      <p className="note">
        Сессии можно завершить сразу на всех устройствах — в кабинете, в
        разделе безопасности.
      </p>
    </div>
  );
}
