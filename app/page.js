'use client';

import React, { useState, useEffect } from 'react';
import { Heart, MessageCircle, PlusSquare, Send, User } from 'lucide-react';

export default function Millgram() {
  const [posts, setPosts] = useState([]);
  const [username, setUsername] = useState('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [commentInputs, setCommentInputs] = useState({});

  useEffect(() => {
    const savedName = localStorage.getItem('millgram_user');
    if (savedName) {
      setUsername(savedName);
    } else {
      const randomUser = 'user_' + Math.floor(1000 + Math.random() * 9000);
      setUsername(randomUser);
      localStorage.setItem('millgram_user', randomUser);
    }
    fetchPosts();
  }, []);

  const fetchPosts = async () => {
    try {
      const res = await fetch('/api/posts');
      if (res.ok) {
        const data = await res.json();
        setPosts(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const MAX_WIDTH = 800;
        const scaleSize = MAX_WIDTH / img.width;
        canvas.width = MAX_WIDTH;
        canvas.height = img.height * scaleSize;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        setImagePreview(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = event.target?.result;
    };
    reader.readAsDataURL(file);
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    if (!imagePreview) return;
    setLoading(true);

    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'create',
          author: username,
          image: imagePreview,
          caption,
        }),
      });

      if (res.ok) {
        const updated = await res.json();
        setPosts(Array.isArray(updated) ? updated : []);
        setCaption('');
        setImagePreview('');
        setIsModalOpen(false);
      }
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (postId) => {
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'like', postId }),
    });
    if (res.ok) {
      const updated = await res.json();
      setPosts(Array.isArray(updated) ? updated : []);
    }
  };

  const handleComment = async (postId) => {
    const text = commentInputs[postId];
    if (!text?.trim()) return;

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'comment',
        postId,
        author: username,
        text,
      }),
    });

    if (res.ok) {
      const updated = await res.json();
      setPosts(Array.isArray(updated) ? updated : []);
      setCommentInputs({ ...commentInputs, [postId]: '' });
    }
  };

  const changeName = () => {
    const newName = prompt('Введи свой ник в Millgram:', username);
    if (newName && newName.trim()) {
      setUsername(newName.trim());
      localStorage.setItem('millgram_user', newName.trim());
    }
  };

  return (
    <div className="min-h-screen bg-black text-white pb-20">
      <header className="sticky top-0 z-10 bg-black/90 backdrop-blur border-b border-zinc-800 px-4 py-3">
        <div className="max-w-md mx-auto flex justify-between items-center">
          <h1 className="text-2xl font-bold tracking-tight bg-gradient-to-r from-pink-500 via-purple-500 to-indigo-500 bg-clip-text text-transparent">
            Millgram
          </h1>
          <div className="flex items-center gap-4">
            <button
              onClick={changeName}
              className="flex items-center gap-1 text-xs bg-zinc-900 border border-zinc-700 px-2.5 py-1.5 rounded-full hover:bg-zinc-800"
            >
              <User size={14} />
              {username}
            </button>
            <button
              onClick={() => setIsModalOpen(true)}
              className="text-white hover:text-pink-500 transition"
              title="Новый пост"
            >
              <PlusSquare size={26} />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-md mx-auto pt-4 px-2 space-y-6">
        {posts.length === 0 ? (
          <div className="text-center text-zinc-500 py-20">
            Пока нет постов. Нажми <span className="text-white font-bold">+</span> сверху, чтобы выложить первый!
          </div>
        ) : (
          posts.map((post) => (
            <article key={post.id} className="bg-zinc-950 border border-zinc-800 rounded-xl overflow-hidden">
              <div className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-amber-500 to-fuchsia-600 flex items-center justify-center font-bold text-sm">
                    {post.author?.[0]?.toUpperCase() || '?'}
                  </div>
                  <span className="font-semibold text-sm">{post.author}</span>
                </div>
                <span className="text-xs text-zinc-500">{post.createdAt}</span>
              </div>

              <img src={post.image} alt="Post" className="w-full max-h-[500px] object-cover bg-zinc-900" />

              <div className="p-4 space-y-2">
                <div className="flex items-center gap-4">
                  <button
                    onClick={() => handleLike(post.id)}
                    className="flex items-center gap-1.5 text-zinc-200 hover:text-red-500 transition active:scale-125"
                  >
                    <Heart size={24} className={post.likes > 0 ? 'fill-red-500 text-red-500' : ''} />
                    <span className="text-sm font-semibold">{post.likes}</span>
                  </button>
                  <div className="flex items-center gap-1.5 text-zinc-400">
                    <MessageCircle size={24} />
                    <span className="text-sm">{post.comments?.length || 0}</span>
                  </div>
                </div>

                {post.caption && (
                  <p className="text-sm">
                    <span className="font-semibold mr-2">{post.author}</span>
                    <span className="text-zinc-200">{post.caption}</span>
                  </p>
                )}

                {post.comments?.length > 0 && (
                  <div className="space-y-1 pt-1 border-t border-zinc-900">
                    {post.comments.map((c, idx) => (
                      <p key={idx} className="text-xs text-zinc-300">
                        <span className="font-semibold text-white mr-1.5">{c.author}:</span>
                        {c.text}
                      </p>
                    ))}
                  </div>
                )}

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="text"
                    placeholder="Добавить комментарий..."
                    value={commentInputs[post.id] || ''}
                    onChange={(e) => setCommentInputs({ ...commentInputs, [post.id]: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && handleComment(post.id)}
                    className="flex-1 bg-transparent text-xs text-white placeholder-zinc-500 focus:outline-none"
                  />
                  <button
                    onClick={() => handleComment(post.id)}
                    className="text-blue-500 hover:text-blue-400 text-xs font-semibold"
                  >
                    <Send size={16} />
                  </button>
                </div>
              </div>
            </article>
          ))
        )}
      </main>

      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <form
            onSubmit={handlePublish}
            className="bg-zinc-900 border border-zinc-800 rounded-2xl w-full max-w-sm p-5 space-y-4"
          >
            <div className="flex justify-between items-center">
              <h2 className="font-bold text-lg">Новый пост в Millgram</h2>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-zinc-400 hover:text-white"
              >
                ✕
              </button>
            </div>

            <label className="block border-2 border-dashed border-zinc-700 rounded-xl p-6 text-center cursor-pointer hover:border-pink-500 transition">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="max-h-56 mx-auto rounded-lg" />
              ) : (
                <span className="text-sm text-zinc-400">Нажми, чтобы выбрать фото</span>
              )}
              <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" required />
            </label>

            <textarea
              placeholder="Напиши подпись к фото..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              className="w-full bg-zinc-950 border border-zinc-800 rounded-lg p-2.5 text-sm text-white focus:outline-none focus:border-pink-500"
            />

            <button
              type="submit"
              disabled={loading || !imagePreview}
              className="w-full py-2.5 rounded-lg font-semibold text-sm bg-gradient-to-r from-pink-500 to-purple-600 hover:opacity-90 disabled:opacity-50"
            >
              {loading ? 'Публикация...' : 'Опубликовать'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
         className="w-full py-2.5 rounded-lg font-semibold text-sm bg-gradient-to-r from-pink-500 to-purple-600 hover:opacity-90 disabled:opacity-50"
            >
              {loading ? 'Публикация...' : 'Опубликовать'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
    }
    
