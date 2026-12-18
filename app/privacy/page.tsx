import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/LegalPage";
import { CONTACT_EMAIL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How Parrot handles your audio, transcripts, resume and webcam data.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage title="Privacy Policy" updated="November 27, 2026">
      <p>
        Parrot helps you practice interviews and speaking out loud. This page explains what we collect, why, who
        processes it, how long we keep it, and how you can delete it.
      </p>

      <h2>What we collect</h2>
      <ul>
        <li>
          <strong>Your sign-in:</strong> you sign in with Google. We receive your name, email address and profile
          picture to show you who&apos;s signed in, and we store only Google&apos;s account id to link your practice
          sessions to you.
        </li>
        <li>
          <strong>What you give us to set up a practice:</strong> for mock interviews, the job description and the
          résumé text you upload or paste.
        </li>
        <li>
          <strong>Your answers as text:</strong> transcripts of what you said, the questions you were asked, and the
          feedback report Tota writes.
        </li>
        <li>
          <strong>Body-language summary (only if you turn on your camera):</strong> counts such as how often you looked
          at the camera or changed posture. Your video is analysed on your own device and is never uploaded or stored.
        </li>
      </ul>

      <h2>Your voice recordings</h2>
      <p>
        When you answer, your recording is sent to our server only so it can be turned into text, and then it is
        discarded. We do not store your audio. If your browser offers built-in speech recognition (for example
        Chrome), your browser may send audio to its own provider (such as Google) to produce live captions.
      </p>

      <h2>Trying Parrot without an account</h2>
      <p>
        On the free try page you can answer one question without signing in. Your answer is turned into text (by your
        browser&apos;s live captions or by Deepgram), sent to Groq to write short feedback, and shown back to you. It is
        not stored. To limit each visitor to a few tries a day, your IP address is counted in Upstash and that count
        expires after 24 hours.
      </p>
      <p>
        You can also take one mock interview, and each part of one IELTS Speaking test, without signing in. To run them
        and show you your report, we store the job description and résumé text you give us, the questions, your answers
        as text and the feedback, like any other practice session, and set a cookie with a
        random id so only your browser can open them. The cookie lasts 30 days. If you sign in on the same browser,
        those sessions move to your account, where you can delete them. Otherwise they are deleted automatically after
        90 days.
      </p>

      <h2>How we use it</h2>
      <ul>
        <li>To run your practice: generating questions, follow-ups and your feedback report.</li>
        <li>To show you your past practice sessions.</li>
        <li>To keep the service safe and fair, for example limiting how many sessions one account can start.</li>
        <li>To see which pages people use and to find and fix errors.</li>
      </ul>
      <p>We do not sell your data, and we do not use it for advertising.</p>

      <h2>Who processes your data</h2>
      <p>We use these service providers to run Parrot. Each only receives what it needs for its job:</p>
      <ul>
        <li><strong>Google</strong>: signing you in.</li>
        <li><strong>Vercel</strong>: hosting the website and its servers.</li>
        <li>
          <strong>Vercel Web Analytics</strong>: counting page views, without cookies. Session ids are removed from
          page addresses before they are sent.
        </li>
        <li>
          <strong>Sentry</strong>: error reports, so we can fix what breaks. Reports include technical details such as
          the page, browser and error message. We remove your answers, transcripts, résumé, job description and
          account details before a report is sent.
        </li>
        <li><strong>MongoDB Atlas</strong> (stored in Mumbai, India): your sessions, transcripts and reports.</li>
        <li><strong>Groq</strong>: the AI that writes questions, follow-ups and feedback from your text.</li>
        <li><strong>Deepgram</strong>: turning recordings into text when live captions aren&apos;t available.</li>
        <li><strong>Upstash</strong>: counting requests per account for rate limiting.</li>
      </ul>

      <h2>How long we keep it</h2>
      <p>
        Practice sessions, transcripts and reports are deleted automatically 90 days after they are created. We keep
        one small record per account: how many practice sessions you have left. If you buy sessions, we also keep a
        record of each purchase (plan, amount, date and the payment provider&apos;s reference) for accounting. Card,
        bKash and other payment details are handled by the payment provider; we never see or store them.
        Deleting your practice data doesn&apos;t remove your session balance or purchase records.
      </p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>
          <strong>Delete your practice data</strong> at any time from{" "}
          <Link href="/account" className="text-moss underline underline-offset-2">My interviews</Link> → Delete my data.
        </li>
        <li>
          <strong>Share a scorecard only if you choose to.</strong> Sharing is off by default. If you create a share
          link for a report, anyone with the link can see your score, your IELTS criterion bands (for IELTS) and one
          &ldquo;keep doing&rdquo; and one &ldquo;work on next&rdquo; note, but never your answers, transcripts,
          résumé, job description or name. Shared pages are hidden from search engines. Choosing Stop sharing, or
          deleting your data, ends the link straight away.
        </li>
        <li>
          <strong>Disconnect Parrot from Google</strong> any time in your Google Account → Security → Third-party
          apps and services.
        </li>
        <li>You can also ask us for a copy of your data or to correct it.</li>
      </ul>

      <h2>Children</h2>
      <p>Parrot is not meant for children under 13, and we don&apos;t knowingly collect their data.</p>

      <h2>Changes</h2>
      <p>If we change this policy in a meaningful way, we&apos;ll update the date above and tell signed-in users.</p>

      <h2>Contact</h2>
      <p>
        Questions about privacy?{" "}
        {CONTACT_EMAIL ? (
          <>
            Email the Parrot team at{" "}
            <a href={`mailto:${CONTACT_EMAIL}`} className="text-moss underline underline-offset-2">{CONTACT_EMAIL}</a>.
          </>
        ) : (
          <>
            You can delete everything yourself from{" "}
            <Link href="/account" className="text-moss underline underline-offset-2">My interviews</Link>.
          </>
        )}
      </p>
    </LegalPage>
  );
}
