# homura's tech blog

## tools

* [storybook](https://homura10059.github.io/tech-blog/storybook/)

## ローカル下書きプレビュー（microCMS）

`pnpm dev` 実行中のみ、microCMS の下書きプレビューを利用できます。本番ビルド（`pnpm build`）には `/preview` ルートおよび下書きデータは含まれません。

### 1. 単一記事プレビュー（追加設定不要）

既存の `.env.local`（`MICRO_CMS_API_KEY`）のまま利用できます。

```text
http://localhost:4321/preview?contentId=<CONTENT_ID>&draftKey=<DRAFT_KEY>
```

microCMS の「posts API > API設定 > 画面プレビュー」に以下を登録すると、編集画面からワンクリックで開けます。

```text
http://localhost:4321/preview?contentId={CONTENT_ID}&draftKey={DRAFT_KEY}
```

### 2. 一覧画面への下書き自動表示（任意）

ローカルの `.env.local` に Management API キー（`MICRO_CMS_MANAGEMENT_API_KEY`、コンテンツのメタ情報取得権限のみ付与）を追加すると、`pnpm dev` 起動時の `/` および `/posts` に下書きが `DRAFT` バッジ付きで自動表示され、そのまま `/preview?...` を開けます。本番環境（Cloudflare）には設定しないでください。

## memo
