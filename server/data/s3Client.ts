import type { Readable } from 'stream'

import { S3Client as Client, GetObjectCommand, ListObjectsV2Command } from '@aws-sdk/client-s3'

import logger from '../../logger'

type S3ClientConfig = {
  region: string
  bucket: string
  accessKeyId?: string
  secretAccessKey?: string
  endpoint?: string
}

type ObjectInfo = {
  key: string
  modified: Date
}

export default class S3Client {
  bucket: string

  s3: Client

  constructor({ region, bucket, endpoint, accessKeyId, secretAccessKey }: S3ClientConfig) {
    this.bucket = bucket
    const credentials =
      accessKeyId && secretAccessKey
        ? {
            accessKeyId,
            secretAccessKey,
          }
        : undefined
    this.s3 = new Client({
      region,
      credentials,
      endpoint,
      forcePathStyle: true,
    })
  }

  /**
   * Downloads an object. The download is cancelled if `abortSignal` is aborted
   */
  async getObject(key: string, abortSignal?: AbortSignal): Promise<string> {
    logger.debug(`S3 Client getting object "${key}"`)
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
    })
    const response = await this.s3.send(command, { abortSignal })
    const readableBody = response.Body as Readable
    const chunks: Uint8Array[] = []
    for await (const chunk of readableBody) {
      // stop as soon as nobody is waiting for the object any more, rather than holding on to more of it
      abortSignal?.throwIfAborted()
      chunks.push(chunk)
    }
    // The download can also be cancelled just as its last chunk arrives.
    // Joining the chunks and making a string of them takes more memory than the chunks themselves, so check again
    abortSignal?.throwIfAborted()
    return Buffer.concat(chunks).toString('utf8')
  }

  /**
   * Lists objects whose key starts with `prefix`. The request is cancelled if `abortSignal` is aborted
   */
  async listObjects(prefix?: string, abortSignal?: AbortSignal): Promise<ObjectInfo[]> {
    logger.debug(`S3 Client listing objects within "${prefix ?? '/'}"`)
    let nextToken: string | undefined
    const objects: ObjectInfo[] = []
    do {
      const command = new ListObjectsV2Command({
        Bucket: this.bucket,
        Prefix: prefix,
        ContinuationToken: nextToken,
      })
      // eslint-disable-next-line no-await-in-loop
      const response = await this.s3.send(command, { abortSignal })
      const contents = response.Contents || []
      const results = contents.map(object => {
        return {
          key: object.Key,
          modified: object.LastModified,
        }
      })
      nextToken = response.NextContinuationToken
      objects.push(...results)
    } while (nextToken)
    return objects
  }
}
