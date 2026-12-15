const paths = {
  like: 'M20.8 8.6c0 4.2-8.8 9.6-8.8 9.6S3.2 12.8 3.2 8.6a4.4 4.4 0 0 1 8.8-.7 4.4 4.4 0 0 1 8.8.7Z',
  reply: 'M20 15a2 2 0 0 1-2 2h-7l-5 4v-4H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h13a2 2 0 0 1 2 2Z',
  post: 'M4 6h16v12H4zM12 9v6m-3-3h6',
  send: 'M21 3 3 10l7 3 3 7 8-17ZM10 13l4-4',
  report: 'M5 21V4m0 1c4-3 5 3 10 0l4-1v10l-4 1c-5 3-6-3-10 0',
  portfolio: 'M4 7h16v13H4zM8 7V4h8v3M4 13h16m-10 0v2h4v-2',
} as const;

export default function CommunityIcon({ kind, active = false }: { kind: keyof typeof paths; active?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill={active ? 'currentColor' : 'none'}
    stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
    className={`shrink-0 motion-safe:transition-transform motion-safe:group-hover:-rotate-6 motion-safe:group-hover:scale-110 motion-safe:group-focus-visible:scale-110 motion-safe:group-active:scale-90 ${active ? 'text-[#9c305d]' : ''}`}>
    <path d={paths[kind]} />
  </svg>;
}
