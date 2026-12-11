"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

export default function FinanceIndexPage() {
  const router = useRouter();
  useEffect(() => {
    router.replace("/finance/dashboard");
  }, [router]);

  return (
    <div className="min-h-[60vh] flex items-center justify-center text-xs font-bold text-[#6B7280]">
      Redirecting to Finance Dashboard...
    </div>
  );
}
