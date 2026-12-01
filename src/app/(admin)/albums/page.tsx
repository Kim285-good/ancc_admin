import type { Metadata } from "next";
import Link from "next/link";
import { buttonClass, PageHeader } from "@/components/ui";
import { listAlbums } from "@/lib/albums";
import { requireAdmin } from "@/lib/auth/require-admin";
import { thumbnail } from "@/lib/cloudinary";

export const metadata: Metadata = { title: "사진첩" };

export default async function AlbumsPage() {
  await requireAdmin();
  const albums = await listAlbums();

  return (
    <>
      <PageHeader
        title="사진첩"
        actions={
          <Link href="/albums/new" className={buttonClass.primary}>
            새 사진첩
          </Link>
        }
      />

      {albums.length === 0 ? (
        <p className="mt-8 rounded-2xl border border-line bg-white p-10 text-center text-muted">
          아직 사진첩이 없습니다. 「새 사진첩」을 눌러 만들어 보세요.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {albums.map((a) => {
            const cover = a.photos[0];
            return (
              <li key={a.id}>
                <Link href={`/albums/${a.id}`} className="flex items-center gap-4 p-4 hover:bg-surface">
                  <div className="size-16 shrink-0 overflow-hidden rounded-lg bg-surface">
                    {cover && (
                      // eslint-disable-next-line @next/next/no-img-element -- Cloudinary 가 썸네일을 만들어 주므로 next/image 최적화가 필요 없습니다
                      <img src={thumbnail(cover.src, 128)} alt="" className="size-full object-cover" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{a.title}</p>
                    <p className="text-sm text-muted">
                      {a.date} · 사진 {a.photos.length}장
                    </p>
                  </div>
                  <span aria-hidden className="text-muted">
                    ›
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
