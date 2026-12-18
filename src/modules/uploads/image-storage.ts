/** Boundary around the image host. */
export interface ImageStorage {
  /** Stores an image that was already validated and returns its public https address. */
  upload(content: Buffer): Promise<string>;
}
