import {
  collection,
  deleteDoc,
  doc,
  DocumentSnapshot,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  startAfter,
  Unsubscribe,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  AccentTheme,
  FollowEdge,
  MoodType,
  NotificationItem,
  NotificationType,
  Post,
  PostComment,
  ReactionCounts,
  ReactionType,
  UserCollection,
  UserProfile,
} from '../types/connectly';
import {
  db,
  handleFirestoreError,
  isOfflineFirestoreError,
  OperationType,
  reconnectFirestore,
  storage,
} from './firebase';
import { extractHashtags, sanitizeExternalUrl, sanitizeText, toMillis } from './utils';

// ---------- Storage Uploads ----------

export async function uploadImageToStorage(
  folder: 'posts' | 'avatars',
  uid: string,
  blob: Blob
): Promise<string> {
  const fileId = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const ext = blob.type === 'image/webp' ? 'webp' : 'jpg';
  const storageRef = ref(storage, `${folder}/${uid}/${fileId}.${ext}`);
  try {
    await uploadBytes(storageRef, blob, { contentType: blob.type });
    return await getDownloadURL(storageRef);
  } catch (error) {
    const code = (error as { code?: string })?.code || '';
    if (code.includes('storage/unauthorized') || code.includes('storage/unauthenticated')) {
      throw new Error('Unable to upload image right now. Please check media storage permissions.');
    }
    throw new Error(
      error instanceof Error
        ? `Image upload failed: ${error.message}`
        : 'Image upload failed. Please try again.'
    );
  }
}

// ---------- Profiles & Usernames ----------

export async function isUsernameAvailable(username: string): Promise<boolean> {
  const lower = username.trim().toLowerCase();
  if (!lower) return false;
  const path = `usernames/${lower}`;
  try {
    const snap = await getDoc(doc(db, 'usernames', lower));
    return !snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getUserProfile(uid: string): Promise<UserProfile | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    return snap.data() as UserProfile;
  } catch (error) {
    if (isOfflineFirestoreError(error)) {
      await reconnectFirestore();
      await new Promise((r) => setTimeout(r, 700));
      try {
        const retrySnap = await getDoc(doc(db, 'users', uid));
        if (!retrySnap.exists()) return null;
        return retrySnap.data() as UserProfile;
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.GET, path);
      }
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function createUserProfile(params: {
  uid: string;
  email: string;
  name: string;
  username: string;
  avatarUrl?: string;
}): Promise<UserProfile> {
  const { uid, email, name, username, avatarUrl = '' } = params;
  const cleanName = sanitizeText(name, 60) || 'Prevora Creator';
  const cleanUsername = username.trim();
  const usernameLower = cleanUsername.toLowerCase();
  const safeAvatar = sanitizeExternalUrl(avatarUrl);

  const available = await isUsernameAvailable(usernameLower);
  if (!available) {
    throw new Error('This username is already taken. Please choose another.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  const publicProfile = {
    uid,
    name: cleanName,
    nameLower: cleanName.toLowerCase(),
    username: cleanUsername,
    usernameLower,
    bio: '',
    website: '',
    avatarUrl: safeAvatar,
    coverUrl: 'preset:aurora',
    vibeEmoji: '✨',
    vibeText: 'New on Prevora',
    accentTheme: 'pink' as AccentTheme,
    interests: [] as string[],
    onboardingDone: false,
    postsCount: 0,
    followersCount: 0,
    followingCount: 0,
    isPublic: true,
    createdAt: now,
    updatedAt: now,
  };

  batch.set(doc(db, 'usernames', usernameLower), { uid, createdAt: now });
  batch.set(doc(db, 'users', uid), publicProfile);
  batch.set(doc(db, 'users', uid, 'private', 'info'), {
    uid,
    email: email.trim().slice(0, 254),
    createdAt: now,
    updatedAt: now,
  });

  try {
    await batch.commit();
    const created = await getUserProfile(uid);
    if (!created) throw new Error('Profile creation could not be verified.');
    return created;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfile(params: {
  currentProfile: UserProfile;
  name: string;
  username: string;
  bio: string;
  website: string;
  avatarUrl: string;
  coverUrl: string;
  vibeEmoji?: string;
  vibeText?: string;
  accentTheme?: AccentTheme;
  interests?: string[];
  onboardingDone?: boolean;
}): Promise<UserProfile> {
  const {
    currentProfile,
    name,
    username,
    bio,
    website,
    avatarUrl,
    coverUrl,
    vibeEmoji,
    vibeText,
    accentTheme,
    interests,
    onboardingDone,
  } = params;
  const uid = currentProfile.uid;
  const cleanName = sanitizeText(name, 60);
  const cleanUsername = username.trim();
  const newUsernameLower = cleanUsername.toLowerCase();
  const oldUsernameLower = currentProfile.usernameLower;
  const cleanBio = sanitizeText(bio, 240);
  const cleanWebsite = sanitizeExternalUrl(website).slice(0, 200);
  const cleanAvatar = sanitizeExternalUrl(avatarUrl).slice(0, 800);
  const cleanCover = sanitizeExternalUrl(coverUrl).slice(0, 800);

  if (!cleanName) {
    throw new Error('Display name cannot be empty.');
  }

  const usernameChanged = newUsernameLower !== oldUsernameLower;
  if (usernameChanged) {
    const available = await isUsernameAvailable(newUsernameLower);
    if (!available) {
      throw new Error('That username is already taken.');
    }
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();

  if (usernameChanged) {
    batch.delete(doc(db, 'usernames', oldUsernameLower));
    batch.set(doc(db, 'usernames', newUsernameLower), { uid, createdAt: now });
  }

  const updatePayload: Record<string, unknown> = {
    name: cleanName,
    nameLower: cleanName.toLowerCase(),
    username: cleanUsername,
    usernameLower: newUsernameLower,
    bio: cleanBio,
    website: cleanWebsite,
    avatarUrl: cleanAvatar,
    coverUrl: cleanCover,
    vibeEmoji: sanitizeText(vibeEmoji ?? currentProfile.vibeEmoji ?? '', 16),
    vibeText: sanitizeText(vibeText ?? currentProfile.vibeText ?? '', 60),
    accentTheme: accentTheme ?? currentProfile.accentTheme ?? 'pink',
    updatedAt: now,
  };

  if (interests !== undefined) {
    updatePayload.interests = interests.slice(0, 12);
  }
  if (onboardingDone !== undefined) {
    updatePayload.onboardingDone = onboardingDone;
  }

  batch.update(doc(db, 'users', uid), updatePayload);

  try {
    await batch.commit();
    const updated = await getUserProfile(uid);
    if (!updated) throw new Error('Unable to reload updated profile.');
    return updated;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function completeUserOnboarding(params: {
  currentProfile: UserProfile;
  avatarUrl?: string;
  vibeEmoji?: string;
  vibeText?: string;
  interests?: string[];
}): Promise<UserProfile> {
  const { currentProfile, avatarUrl, vibeEmoji, vibeText, interests } = params;
  return updateUserProfile({
    currentProfile,
    name: currentProfile.name,
    username: currentProfile.username,
    bio: currentProfile.bio,
    website: currentProfile.website,
    avatarUrl: avatarUrl ?? currentProfile.avatarUrl,
    coverUrl: currentProfile.coverUrl || 'preset:aurora',
    vibeEmoji: vibeEmoji ?? currentProfile.vibeEmoji ?? '✨',
    vibeText: vibeText ?? currentProfile.vibeText ?? '',
    accentTheme: currentProfile.accentTheme ?? 'pink',
    interests: interests ?? currentProfile.interests ?? [],
    onboardingDone: true,
  });
}

export async function searchUsers(term: string): Promise<UserProfile[]> {
  const normalized = term.trim().toLowerCase();
  if (!normalized) return [];
  const path = 'users';
  try {
    const qUsername = query(
      collection(db, 'users'),
      where('isPublic', '==', true),
      where('usernameLower', '>=', normalized),
      where('usernameLower', '<=', normalized + '\uf8ff'),
      limit(12)
    );
    const qName = query(
      collection(db, 'users'),
      where('isPublic', '==', true),
      where('nameLower', '>=', normalized),
      where('nameLower', '<=', normalized + '\uf8ff'),
      limit(12)
    );

    const [snapUser, snapName] = await Promise.all([getDocs(qUsername), getDocs(qName)]);
    const map = new Map<string, UserProfile>();
    snapUser.docs.forEach((d) => map.set(d.id, d.data() as UserProfile));
    snapName.docs.forEach((d) => map.set(d.id, d.data() as UserProfile));
    return Array.from(map.values());
  } catch (error) {
    const msg = error instanceof Error ? error.message : '';
    if (msg.includes('failed-precondition') || msg.includes('index')) {
      try {
        const snap = await getDocs(
          query(collection(db, 'users'), where('isPublic', '==', true), limit(40))
        );
        return snap.docs
          .map((d) => d.data() as UserProfile)
          .filter(
            (u) =>
              u.usernameLower.includes(normalized) ||
              u.nameLower.includes(normalized)
          )
          .slice(0, 15);
      } catch (innerErr) {
        handleFirestoreError(innerErr, OperationType.LIST, path);
      }
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getSuggestedUsers(
  currentUid: string,
  followingIds: Set<string>,
  maxResults = 6
): Promise<UserProfile[]> {
  const path = 'users';
  try {
    const snap = await getDocs(
      query(collection(db, 'users'), where('isPublic', '==', true), limit(25))
    );
    return snap.docs
      .map((d) => d.data() as UserProfile)
      .filter((u) => u.uid !== currentUid && !followingIds.has(u.uid))
      .slice(0, maxResults);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

// ---------- Follow System ----------

export async function getFollowingIds(uid: string): Promise<string[]> {
  const path = `users/${uid}/following`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'following'),
        where('followerUid', '==', uid),
        limit(100)
      )
    );
    return snap.docs.map((d) => d.id);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function listenFollowingIds(
  uid: string,
  onUpdate: (ids: string[]) => void
): Unsubscribe {
  const path = `users/${uid}/following`;
  const q = query(
    collection(db, 'users', uid, 'following'),
    where('followerUid', '==', uid),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      onUpdate(snap.docs.map((d) => d.id));
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function checkIsFollowing(followerUid: string, targetUid: string): Promise<boolean> {
  const path = `users/${followerUid}/following/${targetUid}`;
  try {
    const snap = await getDoc(doc(db, 'users', followerUid, 'following', targetUid));
    return snap.exists();
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function getFollowersList(uid: string): Promise<FollowEdge[]> {
  const path = `users/${uid}/followers`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'followers'),
        where('targetUid', '==', uid),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => d.data() as FollowEdge)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function getFollowingList(uid: string): Promise<FollowEdge[]> {
  const path = `users/${uid}/following`;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'users', uid, 'following'),
        where('followerUid', '==', uid),
        limit(50)
      )
    );
    return snap.docs
      .map((d) => d.data() as FollowEdge)
      .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function toggleFollowUser(params: {
  currentUser: UserProfile;
  targetUser: UserProfile;
  currentlyFollowing: boolean;
}): Promise<boolean> {
  const { currentUser, targetUser, currentlyFollowing } = params;
  if (currentUser.uid === targetUser.uid) return false;

  const batch = writeBatch(db);
  const now = serverTimestamp();

  const followingRef = doc(db, 'users', currentUser.uid, 'following', targetUser.uid);
  const followerRef = doc(db, 'users', targetUser.uid, 'followers', currentUser.uid);
  const currentUserRef = doc(db, 'users', currentUser.uid);
  const targetUserRef = doc(db, 'users', targetUser.uid);

  if (currentlyFollowing) {
    batch.delete(followingRef);
    batch.delete(followerRef);
    batch.update(currentUserRef, { followingCount: increment(-1), updatedAt: now });
    batch.update(targetUserRef, { followersCount: increment(-1), updatedAt: now });
  } else {
    batch.set(followingRef, {
      followerUid: currentUser.uid,
      targetUid: targetUser.uid,
      username: targetUser.username,
      name: targetUser.name,
      avatarUrl: targetUser.avatarUrl || '',
      createdAt: now,
    });
    batch.set(followerRef, {
      followerUid: currentUser.uid,
      targetUid: targetUser.uid,
      username: currentUser.username,
      name: currentUser.name,
      avatarUrl: currentUser.avatarUrl || '',
      createdAt: now,
    });
    batch.update(currentUserRef, { followingCount: increment(1), updatedAt: now });
    batch.update(targetUserRef, { followersCount: increment(1), updatedAt: now });

    const notifRef = doc(collection(db, 'users', targetUser.uid, 'notifications'));
    batch.set(notifRef, {
      recipientId: targetUser.uid,
      actorId: currentUser.uid,
      actorUsername: currentUser.username,
      actorAvatarUrl: currentUser.avatarUrl || '',
      type: 'follow' as NotificationType,
      postId: '',
      postPreviewText: '',
      read: false,
      createdAt: now,
    });
  }

  try {
    await batch.commit();
    return !currentlyFollowing;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${targetUser.uid}/followers`);
  }
}

// ---------- Posts, Explore & Home Feed ----------

export async function createPost(params: {
  author: UserProfile;
  caption: string;
  imageUrl: string;
  mood?: MoodType;
  promptTag?: string;
}): Promise<string> {
  const { author, caption, imageUrl, mood = '', promptTag = '' } = params;
  const cleanCaption = sanitizeText(caption, 2200);
  const cleanImage = sanitizeExternalUrl(imageUrl).slice(0, 800);
  const hashtags = extractHashtags(cleanCaption);

  if (promptTag && !hashtags.includes('dailyprompt')) {
    hashtags.push('dailyprompt');
  }

  if (!cleanCaption && !cleanImage) {
    throw new Error('Add a caption or select an image before publishing.');
  }

  const batch = writeBatch(db);
  const now = serverTimestamp();
  const postRef = doc(collection(db, 'posts'));

  batch.set(postRef, {
    authorId: author.uid,
    authorUsername: author.username,
    authorName: author.name,
    authorAvatarUrl: author.avatarUrl || '',
    caption: cleanCaption,
    imageUrl: cleanImage,
    mood,
    promptTag: sanitizeText(promptTag, 80),
    hashtags: hashtags.slice(0, 10),
    reactionCounts: { love: 0, spark: 0, fire: 0, inspired: 0, clap: 0 },
    likesCount: 0,
    commentsCount: 0,
    createdAt: now,
    updatedAt: now,
  });

  batch.update(doc(db, 'users', author.uid), {
    postsCount: increment(1),
    updatedAt: now,
  });

  try {
    await batch.commit();
    return postRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${postRef.id}`);
  }
}

export async function updatePostCaption(postId: string, caption: string): Promise<void> {
  const cleanCaption = sanitizeText(caption, 2200);
  const hashtags = extractHashtags(cleanCaption);
  const path = `posts/${postId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'posts', postId), {
      caption: cleanCaption,
      hashtags,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deletePost(postId: string, authorId: string): Promise<void> {
  const path = `posts/${postId}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'posts', postId));
    batch.update(doc(db, 'users', authorId), {
      postsCount: increment(-1),
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function getPostById(postId: string): Promise<Post | null> {
  const path = `posts/${postId}`;
  try {
    const snap = await getDoc(doc(db, 'posts', postId));
    if (!snap.exists()) return null;
    return { id: snap.id, ...(snap.data() as Omit<Post, 'id'>) };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchExplorePosts(maxCount = 40): Promise<Post[]> {
  const path = 'posts';
  try {
    const snap = await getDocs(
      query(collection(db, 'posts'), orderBy('createdAt', 'desc'), limit(maxCount))
    );
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Post, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function listenHomeFeed(
  authorIds: string[],
  pageSize: number,
  onPosts: (posts: Post[], lastDoc: DocumentSnapshot | null, hasMore: boolean) => void,
  onError?: (err: Error) => void
): Unsubscribe {
  const uniqueIds = Array.from(new Set(authorIds)).slice(0, 30);
  if (uniqueIds.length === 0) {
    onPosts([], null, false);
    return () => {};
  }

  let activeUnsub: Unsubscribe = () => {};
  let disposed = false;

  const indexedQuery = query(
    collection(db, 'posts'),
    where('authorId', 'in', uniqueIds),
    orderBy('createdAt', 'desc'),
    limit(pageSize)
  );

  const attachFallback = () => {
    if (disposed) return;
    const fallbackQuery = query(
      collection(db, 'posts'),
      where('authorId', 'in', uniqueIds),
      limit(Math.max(pageSize, 40))
    );
    activeUnsub = onSnapshot(
      fallbackQuery,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Post, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        onPosts(list.slice(0, pageSize), null, false);
      },
      (err) => {
        if (onError) onError(err);
        else handleFirestoreError(err, OperationType.LIST, 'posts');
      }
    );
  };

  activeUnsub = onSnapshot(
    indexedQuery,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Post, 'id'>),
      }));
      const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
      onPosts(list, lastDoc, snap.docs.length === pageSize);
    },
    (error) => {
      const msg = error.message || '';
      if (msg.includes('failed-precondition') || msg.includes('index')) {
        attachFallback();
        return;
      }
      if (onError) onError(error);
      else handleFirestoreError(error, OperationType.LIST, 'posts');
    }
  );

  return () => {
    disposed = true;
    activeUnsub();
  };
}

export async function fetchNextFeedPage(
  authorIds: string[],
  cursor: DocumentSnapshot,
  pageSize: number
): Promise<{ posts: Post[]; lastDoc: DocumentSnapshot | null; hasMore: boolean }> {
  const uniqueIds = Array.from(new Set(authorIds)).slice(0, 30);
  if (uniqueIds.length === 0) return { posts: [], lastDoc: null, hasMore: false };
  try {
    const q = query(
      collection(db, 'posts'),
      where('authorId', 'in', uniqueIds),
      orderBy('createdAt', 'desc'),
      startAfter(cursor),
      limit(pageSize)
    );
    const snap = await getDocs(q);
    const posts = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<Post, 'id'>),
    }));
    const lastDoc = snap.docs.length > 0 ? snap.docs[snap.docs.length - 1] : null;
    return { posts, lastDoc, hasMore: snap.docs.length === pageSize };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'posts');
  }
}

export function listenUserPosts(
  uid: string,
  onPosts: (posts: Post[]) => void
): Unsubscribe {
  let activeUnsub: Unsubscribe = () => {};
  let disposed = false;

  const indexedQ = query(
    collection(db, 'posts'),
    where('authorId', '==', uid),
    orderBy('createdAt', 'desc'),
    limit(40)
  );

  const attachFallback = () => {
    if (disposed) return;
    const fallbackQ = query(
      collection(db, 'posts'),
      where('authorId', '==', uid),
      limit(40)
    );
    activeUnsub = onSnapshot(
      fallbackQ,
      (snap) => {
        const list = snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Post, 'id'>) }))
          .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
        onPosts(list);
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'posts')
    );
  };

  activeUnsub = onSnapshot(
    indexedQ,
    (snap) => {
      const list = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<Post, 'id'>),
      }));
      onPosts(list);
    },
    (error) => {
      if ((error.message || '').includes('index') || (error.message || '').includes('failed-precondition')) {
        attachFallback();
        return;
      }
      handleFirestoreError(error, OperationType.LIST, 'posts');
    }
  );

  return () => {
    disposed = true;
    activeUnsub();
  };
}

// ---------- Sparks & Reactions ----------

export async function getUserPostReaction(
  postId: string,
  uid: string
): Promise<ReactionType | null> {
  const path = `posts/${postId}/likes/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'posts', postId, 'likes', uid));
    if (!snap.exists()) return null;
    const data = snap.data() as { reaction?: ReactionType };
    return data.reaction || 'love';
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function setPostReaction(params: {
  post: Post;
  currentUser: UserProfile;
  previousReaction: ReactionType | null;
  nextReaction: ReactionType | null;
}): Promise<ReactionType | null> {
  const { post, currentUser, previousReaction, nextReaction } = params;
  if (previousReaction === nextReaction) return nextReaction;

  const likeRef = doc(db, 'posts', post.id, 'likes', currentUser.uid);
  const postRef = doc(db, 'posts', post.id);
  const now = serverTimestamp();

  const currentCounts: ReactionCounts = {
    love: post.reactionCounts?.love ?? post.likesCount ?? 0,
    spark: post.reactionCounts?.spark ?? 0,
    fire: post.reactionCounts?.fire ?? 0,
    inspired: post.reactionCounts?.inspired ?? 0,
    clap: post.reactionCounts?.clap ?? 0,
  };

  if (previousReaction) {
    currentCounts[previousReaction] = Math.max(0, (currentCounts[previousReaction] || 0) - 1);
  }
  if (nextReaction) {
    currentCounts[nextReaction] = (currentCounts[nextReaction] || 0) + 1;
  }

  const batch = writeBatch(db);

  if (previousReaction && !nextReaction) {
    // Removing reaction
    batch.delete(likeRef);
    batch.update(postRef, {
      likesCount: increment(-1),
      reactionCounts: currentCounts,
      updatedAt: now,
    });
  } else if (!previousReaction && nextReaction) {
    // Adding new reaction
    batch.set(likeRef, {
      uid: currentUser.uid,
      reaction: nextReaction,
      createdAt: now,
    });
    batch.update(postRef, {
      likesCount: increment(1),
      reactionCounts: currentCounts,
      updatedAt: now,
    });

    if (post.authorId !== currentUser.uid) {
      const notifRef = doc(collection(db, 'users', post.authorId, 'notifications'));
      batch.set(notifRef, {
        recipientId: post.authorId,
        actorId: currentUser.uid,
        actorUsername: currentUser.username,
        actorAvatarUrl: currentUser.avatarUrl || '',
        type: 'like' as NotificationType,
        postId: post.id,
        postPreviewText: sanitizeText(post.caption, 100),
        read: false,
        createdAt: now,
      });
    }
  } else if (previousReaction && nextReaction) {
    // Switching reaction type
    batch.update(likeRef, {
      reaction: nextReaction,
      updatedAt: now,
    });
    batch.update(postRef, {
      reactionCounts: currentCounts,
      updatedAt: now,
    });
  }

  try {
    await batch.commit();
    return nextReaction;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `posts/${post.id}/likes/${currentUser.uid}`);
  }
}

// ---------- Comments ----------

export function listenPostComments(
  postId: string,
  onComments: (comments: PostComment[]) => void
): Unsubscribe {
  const path = `posts/${postId}/comments`;
  const q = query(
    collection(db, 'posts', postId, 'comments'),
    where('postId', '==', postId),
    limit(100)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<PostComment, 'id'>),
        }))
        .sort((a, b) => toMillis(a.createdAt) - toMillis(b.createdAt));
      onComments(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function addComment(params: {
  post: Post;
  author: UserProfile;
  text: string;
}): Promise<void> {
  const { post, author, text } = params;
  const cleanText = sanitizeText(text, 500);
  if (!cleanText) throw new Error('Comment cannot be empty.');

  const batch = writeBatch(db);
  const now = serverTimestamp();
  const commentRef = doc(collection(db, 'posts', post.id, 'comments'));

  batch.set(commentRef, {
    postId: post.id,
    authorId: author.uid,
    authorUsername: author.username,
    authorAvatarUrl: author.avatarUrl || '',
    text: cleanText,
    createdAt: now,
  });

  batch.update(doc(db, 'posts', post.id), {
    commentsCount: increment(1),
    updatedAt: now,
  });

  if (post.authorId !== author.uid) {
    const notifRef = doc(collection(db, 'users', post.authorId, 'notifications'));
    batch.set(notifRef, {
      recipientId: post.authorId,
      actorId: author.uid,
      actorUsername: author.username,
      actorAvatarUrl: author.avatarUrl || '',
      type: 'comment' as NotificationType,
      postId: post.id,
      postPreviewText: cleanText.slice(0, 100),
      read: false,
      createdAt: now,
    });
  }

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `posts/${post.id}/comments`);
  }
}

export async function deleteComment(postId: string, commentId: string): Promise<void> {
  const batch = writeBatch(db);
  batch.delete(doc(db, 'posts', postId, 'comments', commentId));
  batch.update(doc(db, 'posts', postId), {
    commentsCount: increment(-1),
    updatedAt: serverTimestamp(),
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `posts/${postId}/comments/${commentId}`);
  }
}

// ---------- Private Collections ----------

export function listenUserCollections(
  uid: string,
  onCollections: (cols: UserCollection[]) => void
): Unsubscribe {
  const path = `users/${uid}/collections`;
  const q = query(
    collection(db, 'users', uid, 'collections'),
    where('ownerId', '==', uid),
    limit(30)
  );
  return onSnapshot(
    q,
    (snap) => {
      const cols = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<UserCollection, 'id'>),
        }))
        .sort((a, b) => toMillis(b.updatedAt) - toMillis(a.updatedAt));
      onCollections(cols);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function createUserCollection(params: {
  uid: string;
  name: string;
  initialPost?: Post;
}): Promise<string> {
  const { uid, name, initialPost } = params;
  const cleanName = sanitizeText(name, 60);
  if (!cleanName) throw new Error('Collection name cannot be empty.');

  const colRef = doc(collection(db, 'users', uid, 'collections'));
  const now = serverTimestamp();
  const batch = writeBatch(db);
  batch.set(colRef, {
    ownerId: uid,
    name: cleanName,
    postIds: initialPost ? [initialPost.id] : [],
    coverImageUrl: initialPost?.imageUrl ? sanitizeExternalUrl(initialPost.imageUrl) : '',
    createdAt: now,
    updatedAt: now,
  });

  try {
    await batch.commit();
    return colRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `users/${uid}/collections/${colRef.id}`);
  }
}

export async function togglePostInCollection(params: {
  uid: string;
  col: UserCollection;
  post: Post;
}): Promise<boolean> {
  const { uid, col, post } = params;
  const exists = col.postIds.includes(post.id);
  const nextIds = exists
    ? col.postIds.filter((id) => id !== post.id)
    : [...col.postIds, post.id].slice(0, 100);

  const nextCover =
    col.coverImageUrl || (!exists && post.imageUrl ? sanitizeExternalUrl(post.imageUrl) : '');

  const path = `users/${uid}/collections/${col.id}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'collections', col.id), {
      postIds: nextIds,
      coverImageUrl: nextCover,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return !exists;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteUserCollection(uid: string, collectionId: string): Promise<void> {
  const path = `users/${uid}/collections/${collectionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'collections', collectionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

// ---------- Notifications ----------

export function listenNotifications(
  uid: string,
  onItems: (items: NotificationItem[]) => void
): Unsubscribe {
  const path = `users/${uid}/notifications`;
  const q = query(
    collection(db, 'users', uid, 'notifications'),
    where('recipientId', '==', uid),
    limit(35)
  );
  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationItem, 'id'>),
        }))
        .sort((a, b) => toMillis(b.createdAt) - toMillis(a.createdAt));
      onItems(items);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  );
}

export async function markNotificationRead(uid: string, notificationId: string): Promise<void> {
  const path = `users/${uid}/notifications/${notificationId}`;
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'users', uid, 'notifications', notificationId), { read: true });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(
  uid: string,
  unreadIds: string[]
): Promise<void> {
  if (unreadIds.length === 0) return;
  const path = `users/${uid}/notifications`;
  try {
    const batch = writeBatch(db);
    unreadIds.slice(0, 40).forEach((id) => {
      batch.update(doc(db, 'users', uid, 'notifications', id), { read: true });
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
