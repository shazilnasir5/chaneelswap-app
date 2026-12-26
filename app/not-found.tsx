import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-site px-4 py-14 sm:px-6 sm:py-20">
      <div className="card mx-auto max-w-xl px-6 py-12 text-center sm:py-16">
        <div className="text-[110px] font-extrabold leading-none tracking-tight text-app-accentText sm:text-[160px]">
          404
        </div>
        <h1 className="mt-4 text-[28px] font-bold text-app-text">Page Not Found</h1>
        <p className="mx-auto mt-2 max-w-md text-[15px] leading-6 text-app-muted">
          The page you are looking for doesn&apos;t exist or has been moved.
        </p>
        <div className="mt-7 flex flex-wrap justify-center gap-3">
          <Link href="/" className="btn-primary !px-8 !py-3.5 !text-base">
            Back to Home
          </Link>
          <Link href="/listings" className="btn-secondary !px-8 !py-3.5 !text-base">
            Browse channels
          </Link>
        </div>
      </div>
    </div>
  );
}
