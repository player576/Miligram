import { Redis } from '@upstash/redis';
import { NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const POSTS_KEY = 'millgram:posts';
const FOLLOWING_KEY = 'millgram:following';

function getRedis() {
  if (!process.env.UPSTASH_REDIS_REST_URL || !process.env.UPSTASH_REDIS_REST_TOKEN) {
    return null;
  }
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL,
    token: process.env.UPSTASH_REDIS_REST_TOKEN,
  });
}

function normalizePosts(rawPosts) {
  if (!Array.isArray(rawPosts)) return [];
  return rawPosts.map((post) => {
    const likedBy = Array.isArray(post.likedBy) ? post.likedBy : [];
    const likes = likedBy.length > 0 ? likedBy.length : Number(post.likes) || 0;
    return {
      ...post,
      kind: post.kind === 'millis' ? 'millis' : 'post',
      mediaType: post.mediaType === 'video' ? 'video' : 'image',
      likedBy,
      likes,
      comments: Array.isArray(post.comments) ? post.comments : [],
    };
  });
}

function normalizeFollowing(rawFollowing) {
  if (!rawFollowing || typeof rawFollowing !== 'object') return {};
  const result = {};
  for (const [user, list] of Object.entries(rawFollowing)) {
    result[user] = Array.isArray(list) ? list : [];
  }
  return result;
}

export async function GET(req) {
  try {
    const redis = getRedis();
    if (!redis) {
      return NextResponse.json({ posts: [], following: [] });
    }

    const { searchParams } = new URL(req.url);
    const user = String(searchParams.get('user') || '').trim();

    const posts = normalizePosts((await redis.get(POSTS_KEY)) || []);
    const followingMap = normalizeFollowing((await redis.get(FOLLOWING_KEY)) || {});
    const following = user ? followingMap[user] || [] : [];

    return NextResponse.json({ posts, following });
  } catch (error) {
    console.error('GET /api/posts error:', error);
    return NextResponse.json({ error: 'Ошибка загрузки данных' }, { status: 500 });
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
    let posts = normalizePosts((await redis.get(POSTS_KEY)) || []);
    const followingMap = normalizeFollowing((await redis.get(FOLLOWING_KEY)) || {});

    if (body.action === 'create') {
      const newPost = {
        id: Date.now().toString(),
        author: String(body.author || 'Аноним').slice(0, 40),
        kind: body.kind === 'millis' ? 'millis' : 'post',
        mediaType: body.mediaType === 'video' ? 'video' : 'image',
        image: String(body.image || ''),
        caption: String(body.caption || '').slice(0, 500),
        likes: 0,
        likedBy: [],
        comments: [],
        createdAt: new Date().toLocaleString('ru-RU', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
      };
      posts = [newPost, ...posts].slice(0, 80);
    }

    if (body.action === 'like') {
      const user = String(body.user || body.author || 'anon').trim() || 'anon';
      posts = posts.map((post) => {
        if (post.id !== body.postId) return post;

        const alreadyLiked = post.likedBy.includes(user);
        const updatedLikedBy = alreadyLiked
          ? post.likedBy.filter((u) => u !== user)
          : [...post.likedBy, user];

        return {
          ...post,
          likedBy: updatedLikedBy,
          likes: updatedLikedBy.length,
        };
      });
    }

    if (body.action === 'comment') {
      const cleanText = String(body.text || '').trim().slice(0, 300);
      if (cleanText) {
        posts = posts.map((post) =>
          post.id === body.postId
            ? {
                ...post,
                comments: [
                  ...post.comments,
                  { author: String(body.author || 'Гость').slice(0, 40), text: cleanText },
                ],
              }
            : post
        );
      }
    }

    if (body.action === 'delete') {
      const currentUser = String(body.user || body.author || '').trim();
      const targetPost = posts.find((post) => post.id === body.postId);

      if (!targetPost) {
        return NextResponse.json({ error: 'Пост не найден' }, { status: 404 });
      }

      if (!currentUser || targetPost.author !== currentUser) {
        return NextResponse.json(
          { error: 'Удалять можно только свои посты' },
          { status: 403 }
        );
      }

      posts = posts.filter((post) => post.id !== body.postId);
    }

    if (body.action === 'follow') {
      const user = String(body.user || '').trim();
      const targetUser = String(body.targetUser || '').trim();

      if (user && targetUser && user !== targetUser) {
        const currentList = followingMap[user] || [];
        const isFollowing = currentList.includes(targetUser);
        followingMap[user] = isFollowing
          ? currentList.filter((name) => name !== targetUser)
          : [...currentList, targetUser];
        await redis.set(FOLLOWING_KEY, followingMap);
      }
    }

    await redis.set(POSTS_KEY, posts);

    const activeUser = String(body.user || body.author || '').trim();
    const following = activeUser ? followingMap[activeUser] || [] : [];

    return NextResponse.json({ posts, following });
  } catch (error) {
    console.error('POST /api/posts error:', error);
    return NextResponse.json(
      { error: error?.message || 'Ошибка сервера' },
      { status: 500 }
    );
  }
}
