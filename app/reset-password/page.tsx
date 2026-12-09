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
        <ResetPasswordForm token={token} />
      </section>
    </div>
  );
}
