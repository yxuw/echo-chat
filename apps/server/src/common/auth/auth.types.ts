export type JwtPayload = {
  sub: string;
  tokenType: 'access' | 'refresh';
};

export type RequestUser = {
  id: string;
};
