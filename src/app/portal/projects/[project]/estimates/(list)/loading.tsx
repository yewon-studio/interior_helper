import { ListSkeleton } from '@/shared/ui/states';

export default function Loading() {
  return (
    <main data-screen-id="CL-09" aria-busy="true" className="flex min-w-0 flex-col gap-6">
      <ListSkeleton variant="list" rows={5} />
    </main>
  );
}
