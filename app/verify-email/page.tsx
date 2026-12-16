import Link from "next/link";
import {
  VerifyEmailAction,
  ResendVerificationForm,
} from "@/components/simple-auth-action";
export const metadata = { title: "Подтверждение email" };
export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token = "" } = await searchParams;
  return (
    <div className="shell--form page">
      <section className="stack">
        <h1>Подтверждение почты</h1>
        {token && (
          <p>
            Введи пароль аккаунта. Если ты его не знаешь, сначала{" "}
            <Link className="link-btn" href="/forgot-password">
              задай новый пароль
            </Link>
            , затем снова открой ссылку из письма о подтверждении.
          </p>
        )}
        <VerifyEmailAction token={token} />
        <h2>Новая ссылка</h2>
        <ResendVerificationForm />
        <div className="cluster auth__links">
          <Link href="/login">Перейти ко входу</Link>
        </div>
      </section>
    </div>
  );
}
