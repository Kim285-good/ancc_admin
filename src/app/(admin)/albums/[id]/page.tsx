import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Card, PageHeader } from "@/components/ui";
import { getAlbum } from "@/lib/albums";
import { requireAdmin } from "@/lib/auth/require-admin";
import { thumbnail } from "@/lib/cloudinary";
import { updateAlbum } from "../actions";
import { AlbumForm } from "../AlbumForm";
import { DeleteAlbumButton } from "./DeleteAlbumButton";
import { PhotoGrid } from "./PhotoGrid";
import { PhotoUploader } from "./PhotoUploader";

export const metadata: Metadata = { title: "사진첩 편집" };

export default async function AlbumEditPage({ params }: PageProps<"/albums/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const album = await getAlbum(id);
  if (!album) notFound();

  const siteUrl = process.env.SITE_URL;

  return (
    <>
      <Link href="/albums" className="text-sm text-muted hover:text-ink">
        ← 사진첩
      </Link>
      <div className="mt-4">
        <PageHeader
          title={album.title}
          actions={
            siteUrl && (
              <a
                href={new URL(`/news/gallery/${album.id}`, siteUrl).toString()}
                target="_blank"
                rel="noreferrer"
                className="text-sm font-medium text-accent hover:underline"
              >
                홈페이지에서 보기 ↗
              </a>
            )
          }
        />
      </div>

      <div className="mt-6 grid gap-6 xl:grid-cols-[1fr_22rem]">
        <Card title={`사진 ${album.photos.length}장`}>
          <PhotoUploader albumId={album.id} />
          <div className="mt-6">
            <PhotoGrid
              albumId={album.id}
              photos={album.photos.map((p) => ({ src: p.src, thumb: thumbnail(p.src, 320) }))}
            />
          </div>
        </Card>

        <div className="space-y-6">
          <Card title="사진첩 정보">
            <AlbumForm
              action={updateAlbum.bind(null, album.id)}
              defaults={{ title: album.title, date: album.date, description: album.description ?? "" }}
              submitLabel="저장"
            />
          </Card>
          <Card title="사진첩 삭제">
            <p className="mb-4 text-sm text-muted">사진첩과 그 안의 사진이 모두 삭제되며 되돌릴 수 없습니다.</p>
            <DeleteAlbumButton albumId={album.id} title={album.title} />
          </Card>
        </div>
      </div>
    </>
  );
}
