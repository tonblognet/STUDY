import Link from "next/link";
import { AuthForm } from "@/components/auth-form";

export const metadata = { title: "Регистрация" };

export default function RegisterPage() {
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Регистрация</h1>
        <p className="page-head__lead">
          Сохраняйте программы, расставляйте приоритеты и не теряйте важные
          даты. После регистрации подтвердите адрес электронной почты.
        </p>
        <AuthForm mode="register" />
        <div className="cluster auth__links">
          <span>Уже есть аккаунт?</span>
          <Link href="/login">Войти</Link>
        </div>
      </section>
      <p className="note">
        Мы собираем только те данные, которые нужны для выбора и сопровождения
        поступления.
      </p>
    </div>
  );
}
