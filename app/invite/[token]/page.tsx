import { Suspense } from "react";
import InviteClient from "./InviteClient";

type PageProps = {
  params: Promise<{ token: string }>;
};

async function InvitePageContent({ params }: PageProps) {
  const { token } = await params;

  return <InviteClient token={token} />;
}

function LoadingFallback() {
  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-brand">
          <div className="auth-brand-name">
            EA <span>FORM</span>
          </div>
          <p>YOUR FORM. YOUR RULES.</p>
        </div>

        <div className="auth-heading">
          <h1>Проверяем приглашение</h1>
          <p>Подготавливаем регистрацию...</p>
        </div>
      </div>
    </main>
  );
}

export default function InvitePage({ params }: PageProps) {
  return (
    <Suspense fallback={<LoadingFallback />}>
      <InvitePageContent params={params} />
    </Suspense>
  );
}