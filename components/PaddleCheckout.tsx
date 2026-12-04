"use client";

/* eslint-disable @typescript-eslint/no-explicit-any */
import { useState } from "react";
import Script from "next/script";
import Link from "next/link";

declare global {
  interface Window {
    Paddle?: any;
  }
}

/** Loads Paddle.js, which opens the checkout overlay for the transaction in ?_ptxn=. */
export default function PaddleCheckout({ token, sandbox }: { token: string; sandbox: boolean }) {
  const [state, setState] = useState<"loading" | "open" | "done" | "closed" | "error">("loading");

  const init = () => {
    const Paddle = window.Paddle;
    if (!Paddle || !token) {
      setState("error");
      return;
    }
    if (sandbox) Paddle.Environment.set("sandbox");
    Paddle.Initialize({
      token,
      eventCallback: (event: any) => {
        if (event?.name === "checkout.loaded") setState("open");
        if (event?.name === "checkout.completed") setState("done");
        if (event?.name === "checkout.closed") setState((s) => (s === "done" ? s : "closed"));
      },
    });
  };

  return (
    <div className="mx-auto mt-16 max-w-md px-4 text-center">
      <Script src="https://cdn.paddle.com/paddle/v2/paddle.js" strategy="afterInteractive" onLoad={init} onError={() => setState("error")} />
      {state === "loading" && <p className="text-stone-muted">Opening secure checkout…</p>}
      {state === "open" && <p className="text-stone-muted">Complete your payment in the checkout window.</p>}
      {state === "done" && (
        <div className="space-y-3">
          <h1 className="font-serif text-3xl text-ink">Payment received</h1>
          <p className="text-stone-muted">Your sessions are being added. This usually takes a few seconds.</p>
          <Link href="/account?paid=1" className="inline-block rounded-xl bg-moss px-5 py-2.5 text-sm font-semibold text-cream">
            Go to My interviews
          </Link>
        </div>
      )}
      {state === "closed" && (
        <div className="space-y-3">
          <p className="text-stone-muted">Checkout closed. Nothing was charged.</p>
          <Link href="/pricing" className="text-moss underline underline-offset-2">Back to pricing</Link>
        </div>
      )}
      {state === "error" && (
        <div className="space-y-3">
          <p className="text-stone-muted">The checkout couldn&apos;t load. Turn off ad blockers for this page, then try again.</p>
          <Link href="/pricing" className="text-moss underline underline-offset-2">Back to pricing</Link>
        </div>
      )}
    </div>
  );
}
