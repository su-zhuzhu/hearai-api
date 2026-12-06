export interface AuthUser {
  userId: string;
  /// 会话ID（user_sessions.id），用于 refresh token 吊销
  sid: string;
  isWechatUser?: boolean;
  isGoogleUser?: boolean;
}
