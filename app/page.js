'use client';

import React, { useState, useEffect } from 'react';
import {
  Clapperboard,
  Heart,
  Home,
  LogOut,
  MessageCircle,
  PlusSquare,
  Send,
  Trash2,
  User,
  UserCheck,
  UserPlus,
} from 'lucide-react';

export default function Millgram() {
  const [posts, setPosts] = useState([]);
  const [following, setFollowing] = useState([]);
  const [username, setUsername] = useState('');
  const [authReady, setAuthReady] = useState(false);

  // 'none' | 'login' | 'register'
  const [authMode, setAuthMode] = useState('none');
  const [authInput, setAuthInput] = useState('');
  const [authError, setAuthError] = useState('');

  // 'feed' | 'millis' | 'profile'
  const [activeTab, setActiveTab] = useState('feed');

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [postKind, setPostKind] = useState('post'); // 'post' | 'millis'
  const [mediaType, setMediaType] = useState('image'); // 'image' | 'video'
  const [caption, setCaption] = useState('');
  const [mediaPreview, setMediaPreview] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [commentInputs, setCommentInputs] = useState({});
  const [deletingPostId, setDeletingPostId] = useState('');

  useEffect(() => {
    const savedName = localStorage.getItem('millgram_user');
    if (savedName) {
      setUsername(savedName);
      fetchData(savedName);
    } else {
      fetchData('');
    }
    setAuthReady(true);
  }, []);

  const fetchData = async (currentUser = username) => {
    try {
      const query = currentUser ? `?user=${encodeURIComponent(currentUser)}` : '';
      const res = await fetch(`/api/posts${query}`);
      if (res.ok) {
        const data = await res.json();
        setPosts(Array.isArray(data?.posts) ? data.posts : []);
        setFollowing(Array.isArray(data?.following) ? data.following : []);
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
    if (authMode === 'register' && !accounts.includes(clean)) {
      accounts.push(clean);
      localStorage.setItem('millgram_accounts', JSON.stringify(accounts));
    }

    localStorage.setItem('millgram_user', clean);
    setUsername(clean);
    setAuthInput('');
    setAuthError('');
    setAuthMode('none');
    setActiveTab('feed');
    fetchData(clean);
  };

  const handleLogout = () => {
    localStorage.removeItem('millgram_user');
    setUsername('');
    setFollowing([]);
    setAuthMode('none');
    setAuthInput('');
    setAuthError('');
    setIsModalOpen(false);
    setActiveTab('feed');
  };

  const handleMediaUpload = (e) => {
    setErrorMsg('');
    const file = e.target.files?.[0];
    if (!file) return;

    const isVideo = file.type.startsWith('video/');
    if (postKind === 'millis' && isVideo) {
      if (file.size > 3 * 1024 * 1024) {
        setErrorMsg('Для Милис выбери короткое видео до 3 МБ');
        return;
      }
      const reader = new FileReader();
      reader.onload = (event) => {
        setMediaType('video');
        setMediaPreview(String(event.target?.result || ''));
      };
      reader.readAsDataURL(file);
      return;
    }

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
        setMediaType('image');
        setMediaPreview(canvas.toDataURL('image/jpeg', 0.7));
      };
      img.src = String(event.target?.result || '');
    };
    reader.readAsDataURL(file);
  };

  const openCreateModal = (defaultKind = 'post') => {
    setErrorMsg('');
    setMediaPreview('');
    setCaption('');
    setPostKind(defaultKind);
    setMediaType('image');
    setIsModalOpen(true);
  };

  const handlePublish = async (e) => {
    e.preventDefault();
    setErrorMsg('');

    if (!mediaPreview) {
      setErrorMsg(
        postKind === 'millis' ? 'Сначала выбери видео или фото для Милис' : 'Сначала выбери фото'
      );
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
          kind: postKind,
          mediaType,
          image: mediaPreview,
          caption,
          user: username,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data?.error || `Ошибка публикации (${res.status})`);
        return;
      }

      setPosts(Array.isArray(data?.posts) ? data.posts : []);
      setFollowing(Array.isArray(data?.following) ? data.following : following);
      setCaption('');
      setMediaPreview('');
      setIsModalOpen(false);
      setActiveTab(postKind === 'millis' ? 'millis' : 'feed');
    } catch (err) {
      console.error(err);
      setErrorMsg('Ошибка сети при отправке');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFollow = async (targetAuthor) => {
    if (!targetAuthor || targetAuthor === username) return;

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'follow',
        user: username,
        targetUser: targetAuthor,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setPosts(Array.isArray(data?.posts) ? data.posts : posts);
      setFollowing(Array.isArray(data?.following) ? data.following : following);
    }
  };

  const handleDeletePost = async (post) => {
    if (!post || post.author !== username || deletingPostId) return;

    setDeletingPostId(post.id);
    try {
      const res = await fetch('/api/posts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'delete',
          postId: post.id,
          user: username,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setPosts(Array.isArray(data?.posts) ? data.posts : []);
      } else {
        alert(data?.error || 'Не удалось удалить пост');
      }
    } catch (err) {
      console.error(err);
      alert('Ошибка сети при удалении');
    } finally {
      setDeletingPostId('');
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
      const data = await res.json();
      setPosts(Array.isArray(data?.posts) ? data.posts : posts);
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
        user: username,
      }),
    });

    if (res.ok) {
      const data = await res.json();
      setPosts(Array.isArray(data?.posts) ? data.posts : posts);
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

  const regularPosts = posts.filter((p) => p.kind !== 'millis');
  const feedPosts = regularPosts.filter(
    (p) => p.author === username || following.includes(p.author)
  );
  const millisItems = posts.filter((p) => p.kind === 'millis');
  const myPosts = posts.filter((p) => p.author === username);

  const renderPostCard = (post, isMillisView = false) => {
    const isOwnPost = post.author === username;
    const isFollowingAuthor = following.includes(post.author);
    const isLiked = Array.isArray(post.likedBy) && post.likedBy.includes(username);
    const likesCount = Number(post.likes) || 0;

    return (
      <article
        key={post.id}
        className={isMillisView ? 'mg-millis-card' : 'mg-post'}
      >
        <div className="mg-post-head">
          <div className="mg-author-wrap">
            <div className="mg-avatar">
              {(post.author?.[0] || '?').toUpperCase()}
            </div>
            <span className="mg-author">{post.author}</span>
            {!isOwnPost && (
              <button
                type="button"
                onClick={() => handleToggleFollow(post.author)}
                className={
                  isFollowingAuthor ? 'mg-follow-btn following' : 'mg-follow-btn'
                }
              >
                {isFollowingAuthor ? (
                  <>
                    <UserCheck size={13} />
                    <span>Вы подписаны</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={13} />
                    <span>Подписаться</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="mg-post-meta">
            {isMillisView && <span className="mg-millis-badge">Милис</span>}
            <span className="mg-date">{post.createdAt}</span>
            {isOwnPost && (
              <button
                type="button"
                onClick={() => handleDeletePost(post)}
                disabled={deletingPostId === post.id}
                className="mg-delete-btn"
                title="Удалить свой пост"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>

        {post.mediaType === 'video' ? (
          <video
            src={post.image}
            controls
            playsInline
            className={isMillisView ? 'mg-millis-media' : 'mg-img'}
          />
        ) : (
          <img
            src={post.image}
            alt="Post"
            className={isMillisView ? 'mg-millis-media' : 'mg-img'}
          />
        )}

        <div className="mg-post-body">
          <div className="mg-post-stats">
            <button
              type="button"
              onClick={() => handleLike(post.id)}
              className={isLiked ? 'mg-like-btn liked' : 'mg-like-btn'}
            >
              <Heart size={20} fill={isLiked ? 'currentColor' : 'none'} />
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
  };

  return (
    <div>
      <header className="mg-header">
        <div className="mg-header-inner">
          <div className="mg-logo">miligram</div>
          <div className="mg-actions">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="mg-user-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <User size={14} />
              <span>{username}</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(activeTab === 'millis' ? 'millis' : 'post')}
              className="mg-plus-btn"
              title="Создать"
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
        {activeTab === 'feed' && (
          <>
            {following.length === 0 && (
              <div className="mg-notice">
                <div>
                  В ленте публикаций показываются посты аккаунтов, на которые ты подписан.
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('millis')}
                  className="mg-btn-secondary"
                >
                  Открыть Милис и найти авторов
                </button>
              </div>
            )}

            {feedPosts.length === 0 ? (
              <div className="mg-empty">
                Здесь пока пусто — подпишись на кого-нибудь в <b>Милис</b> или нажми <b>+</b>,
                чтобы выложить свой пост.
              </div>
            ) : (
              feedPosts.map((post) => renderPostCard(post, false))
            )}
          </>
        )}

        {activeTab === 'millis' && (
          <>
            <div className="mg-notice">
              <div>
                <b>Милис</b> — здесь собраны ролики и карточки со всех аккаунтов, даже если ты
                на них ещё не подписан.
              </div>
            </div>

            {millisItems.length === 0 ? (
              <div className="mg-empty">
                В <b>Милис</b> пока нет роликов. Нажми <b>+</b> сверху, чтобы добавить первый!
              </div>
            ) : (
              millisItems.map((item) => renderPostCard(item, true))
            )}
          </>
        )}

        {activeTab === 'profile' && (
          <section className="mg-profile-card">
            <div className="mg-profile-top">
              <div className="mg-author-wrap">
                <div className="mg-profile-avatar">
                  {(username?.[0] || '?').toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: '18px', fontWeight: 800 }}>{username}</div>
                  <div style={{ fontSize: '12px', color: '#a1a1aa' }}>Мой профиль в miligram</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="mg-logout-btn"
              >
                <LogOut size={14} />
                <span>Выйти</span>
              </button>
            </div>

            <div className="mg-stats-row">
              <div className="mg-stat-box">
                <div className="mg-stat-num">{myPosts.length}</div>
                <div className="mg-stat-label">Публикации</div>
              </div>
              <div className="mg-stat-box">
                <div className="mg-stat-num">{following.length}</div>
                <div className="mg-stat-label">Подписки</div>
              </div>
              <div className="mg-stat-box">
                <div className="mg-stat-num">
                  {posts.reduce(
                    (acc, p) => acc + (Array.isArray(p.likedBy) ? p.likedBy.length : 0),
                    0
                  )}
                </div>
                <div className="mg-stat-label">Лайков всего</div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
                Мои подписки ({following.length})
              </div>
              {following.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#71717a' }}>
                  Ты пока ни на кого не подписан.
                </div>
              ) : (
                <div className="mg-following-list">
                  {following.map((person) => (
                    <span key={person} className="mg-chip">
                      {person}
                    </span>
                  ))}
                </divsetAuthError('');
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

  const regularPosts = posts.filter((p) => p.kind !== 'millis');
  const feedPosts = regularPosts.filter(
    (p) => p.author === username || following.includes(p.author)
  );
  const millisItems = posts.filter((p) => p.kind === 'millis');
  const myPosts = posts.filter((p) => p.author === username);

  const renderPostCard = (post, isMillisView = false) => {
    const isOwnPost = post.author === username;
    const isFollowingAuthor = following.includes(post.author);
    const isLiked = Array.isArray(post.likedBy) && post.likedBy.includes(username);
    const likesCount = Number(post.likes) || 0;

    return (
      <article
        key={post.id}
        className={isMillisView ? 'mg-millis-card' : 'mg-post'}
      >
        <div className="mg-post-head">
          <div className="mg-author-wrap">
            <div className="mg-avatar">
              {(post.author?.[0] || '?').toUpperCase()}
            </div>
            <span className="mg-author">{post.author}</span>
            {!isOwnPost && (
              <button
                type="button"
                onClick={() => handleToggleFollow(post.author)}
                className={
                  isFollowingAuthor ? 'mg-follow-btn following' : 'mg-follow-btn'
                }
              >
                {isFollowingAuthor ? (
                  <>
                    <UserCheck size={13} />
                    <span>Вы подписаны</span>
                  </>
                ) : (
                  <>
                    <UserPlus size={13} />
                    <span>Подписаться</span>
                  </>
                )}
              </button>
            )}
          </div>

          <div className="mg-post-meta">
            {isMillisView && <span className="mg-millis-badge">Милис</span>}
            <span className="mg-date">{post.createdAt}</span>
            {isOwnPost && (
              <button
                type="button"
                onClick={() => handleDeletePost(post)}
                disabled={deletingPostId === post.id}
                className="mg-delete-btn"
                title="Удалить свой пост"
              >
                <Trash2 size={15} />
              </button>
            )}
          </div>
        </div>

        {post.mediaType === 'video' ? (
          <video
            src={post.image}
            controls
            playsInline
            className={isMillisView ? 'mg-millis-media' : 'mg-img'}
          />
        ) : (
          <img
            src={post.image}
            alt="Post"
            className={isMillisView ? 'mg-millis-media' : 'mg-img'}
          />
        )}

        <div className="mg-post-body">
          <div className="mg-post-stats">
            <button
              type="button"
              onClick={() => handleLike(post.id)}
              className={isLiked ? 'mg-like-btn liked' : 'mg-like-btn'}
            >
              <Heart size={20} fill={isLiked ? 'currentColor' : 'none'} />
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
  };

  return (
    <div>
      <header className="mg-header">
        <div className="mg-header-inner">
          <div className="mg-logo">miligram</div>
          <div className="mg-actions">
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className="mg-user-btn"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            >
              <User size={14} />
              <span>{username}</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateModal(activeTab === 'millis' ? 'millis' : 'post')}
              className="mg-plus-btn"
              title="Создать"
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
        {activeTab === 'feed' && (
          <>
            {following.length === 0 && (
              <div className="mg-notice">
                <div>
                  В ленте публикаций показываются посты аккаунтов, на которые ты подписан.
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('millis')}
                  className="mg-btn-secondary"
                >
                  Открыть Милис и найти авторов
                </button>
              </div>
            )}

            {feedPosts.length === 0 ? (
              <div className="mg-empty">
                Здесь пока пусто — подпишись на кого-нибудь в <b>Милис</b> или нажми <b>+</b>,
                чтобы выложить свой пост.
              </div>
            ) : (
              feedPosts.map((post) => renderPostCard(post, false))
            )}
          </>
        )}

        {activeTab === 'millis' && (
          <>
            <div className="mg-notice">
              <div>
                <b>Милис</b> — здесь собраны ролики и карточки со всех аккаунтов, даже если ты
                на них ещё не подписан.
              </div>
            </div>

            {millisItems.length === 0 ? (
              <div className="mg-empty">
                В <b>Милис</b> пока нет роликов. Нажми <b>+</b> сверху, чтобы добавить первый!
              </div>
            ) : (
              millisItems.map((item) => renderPostCard(item, true))
            )}
          </>
        )}

        {activeTab === 'profile' && (
          <section className="mg-profile-card">
            <div className="mg-profile-top">
              <div className="mg-author-wrap">
                <div className="mg-profile-avatar">
                  {(username?.[0] || '?').toUpperCase()}
                </div>
                <div>
                  <div style={{ fontSize: '18px', fontWeight: 800 }}>{username}</div>
                  <div style={{ fontSize: '12px', color: '#a1a1aa' }}>Мой профиль в miligram</div>
                </div>
              </div>

              <button
                type="button"
                onClick={handleLogout}
                className="mg-logout-btn"
              >
                <LogOut size={14} />
                <span>Выйти</span>
              </button>
            </div>

            <div className="mg-stats-row">
              <div className="mg-stat-box">
                <div className="mg-stat-num">{myPosts.length}</div>
                <div className="mg-stat-label">Публикации</div>
              </div>
              <div className="mg-stat-box">
                <div className="mg-stat-num">{following.length}</div>
                <div className="mg-stat-label">Подписки</div>
              </div>
              <div className="mg-stat-box">
                <div className="mg-stat-num">
                  {posts.reduce(
                    (acc, p) => acc + (Array.isArray(p.likedBy) ? p.likedBy.length : 0),
                    0
                  )}
                </div>
                <div className="mg-stat-label">Лайков всего</div>
              </div>
            </div>

            <div>
              <div style={{ fontSize: '13px', fontWeight: 700, marginBottom: '8px' }}>
                Мои подписки ({following.length})
              </div>
              {following.length === 0 ? (
                <div style={{ fontSize: '12px', color: '#71717a' }}>
                  Ты пока ни на кого не подписан.
                </div>
              ) : (
                <div className="mg-following-list">
                  {following.map((person) => (
                    <span key={person} className="mg-chip">
                      {person}
                    </span>
                  ))}
                </div  <span className="mg-date">{post.createdAt}</span>
                    {isOwnPost && (
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post)}
                        disabled={deletingPostId === post.id}
                        className="mg-delete-btn"
                        title="Удалить свой пост"
                      >
                        <Trash2 size={15} />
                      </button>
                    )}
                  </div>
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
