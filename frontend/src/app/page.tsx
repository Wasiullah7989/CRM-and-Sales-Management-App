import Link from "next/link";

export default function Home() {
  return (
    <section>
      <p className="text-sm font-medium text-slate-500">CRM workspace</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight text-slate-950">
        Welcome to your workspace
      </h1>
      <p className="mt-3 max-w-xl text-sm leading-6 text-slate-600">
        Review and manage your prospects from the Leads workspace.
      </p>
      <Link
        className="mt-5 inline-flex rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-700"
        href="/leads"
      >
        Open leads
      </Link>
    </section>
  );
}
