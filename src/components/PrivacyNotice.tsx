/** Reassures the user that nothing leaves their device. */
export function PrivacyNotice() {
  return (
    <div className="flex items-start gap-3 rounded-2xl bg-white/[0.03] p-4 ring-1 ring-white/10">
      <svg
        viewBox="0 0 24 24"
        className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400/80"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.6}
        aria-hidden="true"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 3l7 3v5c0 4.5-3 8.2-7 9-4-0.8-7-4.5-7-9V6l7-3z"
        />
        <path strokeLinecap="round" strokeLinejoin="round" d="M9.5 12l1.8 1.8 3.2-3.6" />
      </svg>
      <p className="text-xs leading-relaxed text-white/55">
        <span className="font-medium text-white/75">Private by design.</span>{" "}
        Your camera feed and all face processing stay on this device. No video
        or images are ever uploaded or sent to a server.
      </p>
    </div>
  );
}
