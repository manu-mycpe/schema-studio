import { SignUp } from "@clerk/nextjs";
import { Glow } from "@/features/shared/components/Glow";

export default function SignUpPage() {
  return (
    <main className="relative isolate min-h-[calc(100vh-64px)]">
      <Glow color="green" />
      <div className="mx-auto flex max-w-[480px] flex-col items-center justify-center px-6 pt-24 pb-16">
        <h1 className="mb-8 font-display text-[44px] leading-[1.0] tracking-[-0.03em] text-center">
          Create account
        </h1>
        <SignUp appearance={{ variables: { colorPrimary: "#fcfdff" } }} />
      </div>
    </main>
  );
}
