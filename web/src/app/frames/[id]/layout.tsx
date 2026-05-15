import { Metadata } from 'next';
import { fetchApi } from '@/lib/api';

type Props = {
  params: { id: string }
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const id = params.id;
  const fetchUrl = `/frames/${id}`;

  try {
    const res = await fetchApi<any>(fetchUrl, { next: { revalidate: 60 } });
    const frame = res?.data || res || {};

    const title = frame.title || frame.name || '포솜 프레임';
    const description = frame.description || '이 프레임을 사용하여 멋진 네컷 사진을 만들어보세요!';
    const imageUrl =
      frame.imageUrl || frame.thumbnailUrl || frame.image || 'https://phosom.me/icon.png';

    return {
      title: title,
      description: description,
      openGraph: {
        title: title,
        description: description,
        url: `https://phosom.me/frames/${id}`,
        images: [
          {
            url: imageUrl,
            width: 800,
            height: 600,
            alt: title,
          },
        ],
      },
      twitter: {
        card: 'summary_large_image',
        title: title,
        description: description,
        images: [imageUrl],
      },
    };
  } catch (error) {
    const fallbackImage = 'https://phosom.me/icon.png';
    return {
      title: '포솜 프레임',
      description: '포솜에서 아름다운 네컷 프레임을 만들어보세요.',
      openGraph: {
        images: [{ url: fallbackImage, alt: '포솜' }],
      },
      twitter: {
        card: 'summary_large_image',
        images: [fallbackImage],
      },
    };
  }
}

export default function FrameDetailLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return <>{children}</>;
}
