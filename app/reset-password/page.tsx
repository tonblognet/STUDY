import { ResetPasswordForm } from "@/components/simple-auth-action";
export const metadata = { title: "Новый пароль" };
export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Новый пароль</h1>
        <p className="page-head__lead">
          Используйте уникальную фразу длиной не менее 12 символов.
        </p>
        <ResetPasswordForm token={token} />
      </section>
      <p className="note">
        Надёжный пароль и двухэтапный вход защищают ваш маршрут поступления.
        Пароли хранятся только в виде хеша.
      </p>
    </div>
  );
}
