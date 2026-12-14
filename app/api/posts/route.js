import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const POSTS_KEY = 'millgram:posts';

function getRedis() {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

export async function GET() {
  try {
    const redis = getRedis();
    if (!redis) {
      return NextResponse.json([]);
    }
    const posts = (await redis.get(POSTS_KEY)) || [];
    return NextResponse.json(Array.isArray(posts) ? posts : []);
  } catch (error) {
    console.error('GET /api/posts error:', error);
    return NextResponse.json({ error: 'Ошибка загрузки постов' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const redis = getRedis();
    if (!redis) {
      return NextResponse.json(
        { error: 'Не заданы UPSTASH_REDIS_REST_URL или UPSTASH_REDIS_REST_TOKEN' },
        { status: 500 }
      );
    }

    const body = await req.json();
    let posts = (await redis.get(POSTS_KEY)) || [];
    if (!Array.isArray(posts)) posts = [];

    if (body.action === 'create') {
      const newPost = {
        id: Date.now().toString(),
        author: String(body.author || 'Аноним').slice(0, 40),
        image: String(body.image || ''),
        caption: String(body.caption || '').slice(0, 500),
        likes: 0,
        comments: [],
        createdAt: new Date().toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      posts = [newPost, ...posts].slice(0, 50);
    }

    if (body.action === 'like') {
      posts = posts.map((post) =>
        post.id === body.postId ? { ...post, likes: (Number(post.likes) || 0) + 1 } : post
      );
    }

    if (body.action === 'comment') {
      const cleanText = String(body.text || '').trim().slice(0, 300);
      if (cleanText) {
        posts = posts.map((post) =>
          post.id === body.postId
            ? {
                ...post,
                comments: [
                  ...(Array.isArray(post.comments) ? post.comments : []),
                  { author: String(body.author || 'Гость').slice(0, 40), text: cleanText },
                ],
              }
            : post
        );
      }
    }

    await redis.set(POSTS_KEY, posts);
    return NextResponse.json(posts);
  } catch (error) {
    console.error('POST /api/posts error:', error);
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
  }
}
