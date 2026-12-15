'use client';

import React, { useState, useEffect } from 'react';
import { Heart, LogOut, MessageCircle, PlusSquare, Send, User } from 'lucide-react';

export default function Millgram() {
  const [posts, setPosts] = useState([]);
  const [username, setUsername] = useState('');
  const [authReady, setAuthReady] = useState(false);

  // 'none' | 'login' | 'register'
  const [authMode, setAuthMode] = useState('none');
  const [authInput, setAuthInput] = useState('');
  const [authError, setAuthError] = useState('');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [caption, setCaption] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [commentInputs, setCommentInputs] = useState({});

  useEffect(() => {
    const savedName = localStorage.getItem('millgram_user');
    if (savedName) {
      setUsername(savedName);
    }
    setAuthReady(true);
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

  const handleAuthSubmit = (e) => {
    e.preventDefault();
    const clean = authInput.trim().slice(0, 30);
    if (!clean) {
      setAuthError('Введи ник');
      return;
    }

    const accounts = JSON.parse(localStorage.getItem('millgram_accounts') || '[]');

    if (authMode === 'register') {
      if (!accounts.includes(clean)) {
        accounts.push(clean);
        localStorage.setItem('millgram_accounts', JSON.stringify(accounts));
      }
    }

    localStorage.setItem('millgram_user', clean);
    setUsername(clean);
    setAuthInput('');
    setAuthError('');
    setAuthMode('none');
  };

  const handleLogout = () => {
    localStorage.removeItem('millgram_user');
    setUsername('');
    setAuthMode('none');
    setAuthInput('');
    setAuthError('');
    setIsModalOpen(false);
  };

  const handleImageUpload = (e) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));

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
    setErrorMsg('');

    if (!imagePreview) {
      setErrorMsg('Сначала выбери фото');
      return;
    }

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

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || `Ошибка публикации (${res.status})`);
        return;
      }

      setPosts(Array.isArray(data) ? data : []);
      setCaption('');
      setImagePreview('');
      setIsModalOpen(false);
    } catch (err) {
      console.error(err);
      setErrorMsg('Ошибка сети при отправке поста');
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (postId) => {
    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'like',
        postId,
        user: username,
      }),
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

  if (!authReady) {
    return null;
  }

  if (!username) {
    return (
      <div className="mg-welcome">
        <div className="mg-welcome-card">
          <div className="mg-logo">miligram</div>
          <h1 className="mg-welcome-title">Добро пожаловать в miligram</h1>

          {authMode === 'none' && (
            <div className="mg-welcome-btns">
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthInput('');
                  setAuthMode('login');
                }}
                className="mg-btn-primary"
              >
                Войти
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthError('');
                  setAuthInput('');
                  setAuthMode('register');
                }}
                className="mg-btn-secondary"
              >
                Зарегистрироваться
              </button>
            </div>
          )}

          {authMode !== 'none' && (
            <form onSubmit={handleAuthSubmit} className="mg-auth-form">
              <input
                type="text"
                placeholder={
                  authMode === 'login' ? 'Введи свой ник для входа' : 'Придумай новый ник'
                }
                value={authInput}
                onChange={(e) => {
                  setAuthInput(e.target.value);
                  setAuthError('');
                }}
                className="mg-input"
                autoFocus
              />
              {authError && (
                <div style={{ color: '#f87171', fontSize: '12px' }}>{authError}</div>
              )}
              <button type="submit" className="mg-btn-primary">
                {authMode === 'login' ? 'Войти' : 'Зарегистрироваться'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setAuthMode('none');
                  setAuthError('');
                }}
                className="mg-btn-secondary"
              >
                Назад
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      <header className="mg-header">
        <div className="mg-header-inner">
          <div className="mg-logo">miligram</div>
          <div className="mg-actions">
            <span
              className="mg-user-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <User size={14} />
              <span>{username}</span>
            </span>
            <button
              type="button"
              onClick={() => {
                setErrorMsg('');
                setIsModalOpen(true);
              }}
              className="mg-plus-btn"
              title="Новый пост"
              style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <PlusSquare size={20} />
            </button>
            <button
              type="button"
              onClick={handleLogout}
              className="mg-logout-btn"
              title="Выйти из аккаунта"
            >
              <LogOut size={14} />
              <span>Выйти</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mg-feed">
        {posts.length === 0 ? (
          <div className="mg-empty">
            Пока нет постов. Нажми <b>+</b> сверху, чтобы выложить первый!
          </div>
        ) : (
          posts.map((post) => {
            const isLiked = Array.isArray(post.likedBy) && post.likedBy.includes(username);
            const likesCount = Number(post.likes) || 0;

            return (
              <article key={post.id} className="mg-post">
                <div className="mg-post-head">
                  <div className="mg-author-wrap">
                    <div className="mg-avatar">
                      {(post.author?.[0] || '?').toUpperCase()}
                    </div>
                    <span className="mg-author">{post.author}</span>
                  </div>
                  <span className="mg-date">{post.createdAt}</span>
                </div>

                <img src={post.image} alt="Post" className="mg-img" />

                <div className="mg-post-body">
                  <div className="mg-post-stats">
                    <button
                      type="button"
                      onClick={() => handleLike(post.id)}
                      className={isLiked ? 'mg-like-btn liked' : 'mg-like-btn'}
                    >
                      <Heart
                        size={20}
                        fill={isLiked ? 'currentColor' : 'none'}
                      />
                      <span>{likesCount}</span>
                    </button>
                    <span
                      style={{
                        color: '#a1a1aa',
                        fontSize: '13px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                      }}
                    >
                      <MessageCircle size={19} />
                      <span>{post.comments?.length || 0}</span>
                    </span>
                  </div>

                  {post.caption && (
                    <div className="mg-caption">
                      <b>{post.author}</b> {post.caption}
                    </div>
                  )}

                  {post.comments?.length > 0 && (
                    <div className="mg-comments">
                      {post.comments.map((c, idx) => (
                        <div key={idx} className="mg-comment">
                          <b>{c.author}:</b> {c.text}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mg-comment-form">
                    <input
                      type="text"
                      placeholder="Добавить комментарий..."
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs({ ...commentInputs, [post.id]: e.target.value })
                      }
                      onKeyDown={(e) => e.key === 'Enter' && handleComment(post.id)}
                      className="mg-comment-input"
                    />
                    <button
                      type="button"
                      onClick={() => handleComment(post.id)}
                      className="mg-send-btn"
                      title="Отправить"
                      style={{ display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </main>

      {isModalOpen && (
        <div className="mg-modal-backdrop">
          <form onSubmit={handlePublish} className="mg-modal">
            <div className="mg-modal-top">
              <h3>Новый пост в miligram</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="mg-close-btn"
              >
                ✕
              </button>
            </div>

            <label className="mg-dropzone">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="mg-preview" />
              ) : (
                <span>Нажми, чтобы выбрать фото</span>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
            </label>

            <textarea
              placeholder="Напиши подпись к фото..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              className="mg-textarea"
            />

            <button
              type="submit"
              disabled={loading || !imagePreview}
              className="mg-publish-btn"
            >
              {loading ? 'Публикация...' : 'Опубликовать'}
            </button>

            {errorMsg && (
              <div style={{ color: '#f87171', fontSize: '12px', textAlign: 'center' }}>
                {errorMsg}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
5px',
                      }}
                    
                      <MessageCircle size={19} />
                      <span>{post.comments?.length || 0}</span>
                    </span>
                  </div>

                  {post.caption && (
                    <div className="mg-caption">
                      <b>{post.author}</b> {post.caption}
                    </div>
                  )}

                  {post.comments?.length > 0 && (
                    <div className="mg-comments">
                      {post.comments.map((c, idx) => (
                        <div key={idx} className="mg-comment">
                          <b>{c.author}:</b> {c.text}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mg-comment-form">
                    <input
                      type="text"
                      placeholder="Добавить комментарий..."
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs({ ...commentInputs, [post.id]: e.target.value })
                      }
                      onKeyDown={(e) => e.key === 'Enter' && handleComment(post.id)}
                      className="mg-comment-input"
                    />
                    <button
                      type="button"
                      onClick={() => handleComment(post.id)}
                      className="mg-send-btn"
                      title="Отправить"
                      style={{ display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </main>

      {isModalOpen && (
        <div className="mg-modal-backdrop">
          <form onSubmit={handlePublish} className="mg-modal">
            <div className="mg-modal-top">
              <h3>Новый пост в miligram</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="mg-close-btn"
              >
                ✕
              </button>
            </div>

            <label className="mg-dropzone">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="mg-preview" />
              ) : (
                <span>Нажми, чтобы выбрать фото</span>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
            </label>

            <textarea
              placeholder="Напиши подпись к фото..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              className="mg-textarea"
            />

            <button
              type="submit"
              disabled={loading || !imagePreview}
              className="mg-publish-btn"
            >
              {loading ? 'Публикация...' : 'Опубликовать'}
            </button>

            {errorMsg && (
              <div style={{ color: '#f87171', fontSize: '12px', textAlign: 'center' }}>
                {errorMsg}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
5px',
                      }}
                    >
                      <MessageCircle size={19} />
                      <span>{post.comments?.length || 0}</span>
                    </span>
                  </div>

                  {post.caption && (
                    <div className="mg-caption">
                      <b>{post.author}</b> {post.caption}
                    </div>
                  )}

                  {post.comments?.length > 0 && (
                    <div className="mg-comments">
                      {post.comments.map((c, idx) => (
                        <div key={idx} className="mg-comment">
                          <b>{c.author}:</b> {c.text}
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="mg-comment-form">
                    <input
                      type="text"
                      placeholder="Добавить комментарий..."
                      value={commentInputs[post.id] || ''}
                      onChange={(e) =>
                        setCommentInputs({ ...commentInputs, [post.id]: e.target.value })
                      }
                      onKeyDown={(e) => e.key === 'Enter' && handleComment(post.id)}
                      className="mg-comment-input"
                    />
                    <button
                      type="button"
                      onClick={() => handleComment(post.id)}
                      className="mg-send-btn"
                      title="Отправить"
                      style={{ display: 'inline-flex', alignItems: 'center' }}
                    >
                      <Send size={16} />
                    </button>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </main>

      {isModalOpen && (
        <div className="mg-modal-backdrop">
          <form onSubmit={handlePublish} className="mg-modal">
            <div className="mg-modal-top">
              <h3>Новый пост в miligram</h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="mg-close-btn"
              >
                ✕
              </button>
            </div>

            <label className="mg-dropzone">
              {imagePreview ? (
                <img src={imagePreview} alt="Preview" className="mg-preview" />
              ) : (
                <span>Нажми, чтобы выбрать фото</span>
              )}
              <input
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: 'none' }}
              />
            </label>

            <textarea
              placeholder="Напиши подпись к фото..."
              value={caption}
              onChange={(e) => setCaption(e.target.value)}
              rows={2}
              className="mg-textarea"
            />

            <button
              type="submit"
              disabled={loading || !imagePreview}
              className="mg-publish-btn"
            >
              {loading ? 'Публикация...' : 'Опубликовать'}
            </button>

            {errorMsg && (
              <div style={{ color: '#f87171', fontSize: '12px', textAlign: 'center' }}>
                {errorMsg}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
blish-btn"
            >
              {loading ? 'Публикация...' : 'Опубликовать'}
            </button>

            {errorMsg && (
              <div style={{ color: '#f87171', fontSize: '12px', textAlign: 'center' }}>
                {errorMsg}
              </div>
            )}
          </form>
        </div>
      )}
    </div>
  );
}
