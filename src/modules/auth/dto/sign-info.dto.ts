export interface TokenPair {
  accessToken: string;
  refreshToken: string;
  /// access token 有效期，单位秒
  expiresIn: number;
}

export interface SignInfo extends TokenPair {
  newUser: boolean;
}
