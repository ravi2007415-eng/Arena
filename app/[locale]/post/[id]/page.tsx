import { PostDetailClient } from "@/components/arena/PostDetailClient";

export default async function LocalePostDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <PostDetailClient postId={id} />;
}
