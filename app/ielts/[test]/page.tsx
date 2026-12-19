import type { Metadata } from "next";
import { notFound } from "next/navigation";
import IeltsTestDetail from "@/components/IeltsTestDetail";
import { IELTS_TEST_LIST, testTitle } from "@/lib/config/ieltsTestList";

type Props = { params: { test: string } };

const findTest = (param: string) => IELTS_TEST_LIST.find((t) => String(t.number) === param);

export function generateMetadata({ params }: Props): Metadata {
  const test = findTest(params.test);
  if (!test) return {};
  return {
    title: `IELTS Speaking ${testTitle(test.number)}: ${test.name}`,
    description: `An IELTS Speaking practice test on the topic "${test.name}", with Parts 1, 2 and 3 and an estimated band.`,
    alternates: { canonical: `/ielts/${test.number}` },
  };
}

export default function IeltsTestPage({ params }: Props) {
  const test = findTest(params.test);
  if (!test) notFound();
  return <IeltsTestDetail number={test.number} name={test.name} />;
}
