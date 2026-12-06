import { Timestamp } from 'firebase/firestore';

export type MoodType =
  | ''
  | 'happy'
  | 'inspired'
  | 'chill'
  | 'curious'
  | 'excited'
  | 'grateful';

export type ReactionType = 'love' | 'spark' | 'fire' | 'inspired' | 'clap';

export type AccentTheme = 'violet' | 'pink' | 'orange' | 'emerald' | 'sky';

export interface ReactionCounts {
  love?: number;
  spark?: number;
  fire?: number;
  inspired?: number;
  clap?: number;
}

export interface UserProfile {
  uid: string;
  name: string;
  nameLower: string;
  username: string;
  usernameLower: string;
  bio: string;
  website: string;
  avatarUrl: string;
  coverUrl: string;
  vibeEmoji?: string;
  vibeText?: string;
  accentTheme?: AccentTheme;
  interests?: string[];
  onboardingDone?: boolean;
  postsCount: number;
  followersCount: number;
  followingCount: number;
  isPublic: boolean;
  isDemo?: boolean;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

export interface UserCollection {
  id: string;
  ownerId: string;
  name: string;
  postIds: string[];
  coverImageUrl: string;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

export interface Post {
  id: string;
  authorId: string;
  authorUsername: string;
  authorName: string;
  authorAvatarUrl: string;
  caption: string;
  imageUrl: string;
  aspectRatio?: '4:5' | '1:1';
  mood?: MoodType;
  promptTag?: string;
  hashtags?: string[];
  reactionCounts?: ReactionCounts;
  likesCount: number;
  commentsCount: number;
  isDemo?: boolean;
  createdAt: Timestamp | Date;
  updatedAt: Timestamp | Date;
}

export interface StoryItem {
  id: string;
  authorId: string;
  authorUsername: string;
  authorName: string;
  authorAvatarUrl: string;
  imageUrl: string;
  caption: string;
  createdAt: Date;
  isDemo?: boolean;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  authorUsername: string;
  authorAvatarUrl: string;
  text: string;
  createdAt: Timestamp | Date;
}

export interface FollowEdge {
  followerUid: string;
  targetUid: string;
  username: string;
  name: string;
  avatarUrl: string;
  createdAt: Timestamp | Date;
}

export type NotificationType = 'follow' | 'like' | 'comment';

export interface NotificationItem {
  id: string;
  recipientId: string;
  actorId: string;
  actorUsername: string;
  actorAvatarUrl: string;
  type: NotificationType;
  postId: string;
  postPreviewText: string;
  read: boolean;
  createdAt: Timestamp | Date;
}

export type RouteName =
  | 'feed'
  | 'explore'
  | 'search'
  | 'notifications'
  | 'profile'
  | 'edit-profile'
  | 'settings'
  | 'login'
  | 'register';

export interface RouteState {
  name: RouteName;
  param?: string;
}
