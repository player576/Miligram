import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

const POSTS_KEY = 'millgram:posts';

export async function GET() {
  try {
    const posts = (await redis.get(POSTS_KEY)) || [];
    return NextResponse.json(posts);
  } catch (error) {
    return NextResponse.json({ error: 'Ошибка загрузки постов' }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const body = await req.json();
    let posts = (await redis.get(POSTS_KEY)) || [];

    // Создание нового поста
    if (body.action === 'create') {
      const newPost = {
        id: Date.now().toString(),
        author: body.author || 'Аноним',
        image: body.image,
        caption: body.caption || '',
        likes: 0,
        comments: [],
        createdAt: new Date().toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      posts = [newPost, ...posts].slice(0, 50); // Храним последние 50 постов
    }

    // Лайк поста
    if (body.action === 'like') {
      posts = posts.map((post) =>
        post.id === body.postId ? { ...post, likes: post.likes + 1 } : post
      );
    }

    // Добавление комментария
    if (body.action === 'comment') {
      posts = posts.map((post) =>
        post.id === body.postId
          ? {
              ...post,
              comments: [
                ...post.comments,
                { author: body.author || 'Гость', text: body.text },
              ],
            }
          : post
      );
    }

    await redis.set(POSTS_KEY, posts);
    return NextResponse.json(posts);
  } catch (error) {
    return NextResponse.json({ error: 'Ошибка сервера' }, { status: 500 });
  }
}
