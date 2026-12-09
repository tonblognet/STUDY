import Link from "next/link";
import { ForgotPasswordForm } from "@/components/simple-auth-action";

export const metadata = { title: "Восстановление пароля" };
export default function ForgotPasswordPage() {
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Сброс пароля</h1>
        <ForgotPasswordForm />
        <div className="cluster auth__links">
          <Link href="/login">Вернуться ко входу</Link>
        </div>
      </section>
    </div>
  );
}
