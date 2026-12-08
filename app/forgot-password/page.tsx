import Link from "next/link";
import { ForgotPasswordForm } from "@/components/simple-auth-action";

export const metadata = { title: "Восстановление пароля" };
export default function ForgotPasswordPage() {
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Восстановить пароль</h1>
        <p className="page-head__lead">
          Отправим одноразовую ссылку. В целях безопасности ответ не раскрывает,
          существует ли аккаунт.
        </p>
        <ForgotPasswordForm />
        <div className="cluster auth__links">
          <Link href="/login">Вернуться ко входу</Link>
        </div>
      </section>
      <p className="note">
        После смены пароля все активные сессии будут завершены.
      </p>
    </div>
  );
}
