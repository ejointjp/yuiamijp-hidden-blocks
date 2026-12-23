# yuiami.jp Hidden Blocks

![yuiami.jp Hidden Blocks](.wordpress-org/banner-1544x500.png)

A WordPress plugin that shows or hides any block on a schedule. Set a start date, an end date, or both, and visitors see the block only during that period.

There is no settings screen. Every block gets two fields, "Show from" and "Show until".

[WordPress.org plugin page](https://wordpress.org/plugins/yuiamijp-hidden-blocks/) | [Support forum](https://wordpress.org/support/plugin/yuiamijp-hidden-blocks/) | [日本語](#日本語)

## Features

- Works with core, third-party, and nested blocks.
- Removes the HTML on the server, so a hidden block does not appear in the page source or feeds.
- Marks scheduled blocks in the editor with a dashed outline and an icon, and dims the ones that are hidden now.
- Adds a toolbar button to scheduled blocks, so you can change the dates without opening the sidebar.
- Follows the timezone of your site.
- Saves the dates in the block itself. It adds no options or database tables.

## Limitations

- If your site uses a page cache, a block appears or disappears only after the cache expires. Do not use the plugin for anything that must be gone at an exact time, such as a price or a legal notice.
- The text of a hidden block stays in the post, so the WordPress site search can still find the post by that text. Do not use the plugin to hide sensitive information.

## Requirements

- WordPress 6.6 or later
- PHP 7.4 or later

## Installation

In your WordPress admin, go to **Plugins > Add New** and search for "yuiami.jp Hidden Blocks". After activating it, select a block in the editor and open **Visibility schedule** in the sidebar.

## Development

The built files are not in this repository. To run the plugin from source, you need Node.js 24 and [pnpm](https://pnpm.io/) 11. Clone the repository into `wp-content/plugins/`, then build it:

```bash
git clone https://github.com/ejointjp/yuiamijp-hidden-blocks.git
cd yuiamijp-hidden-blocks
pnpm install
pnpm build
```

- `pnpm start` rebuilds when a file changes.
- `pnpm test:php` tests the PHP code that decides whether a block is hidden. It does not need WordPress.
- `pnpm lint:all` checks the JavaScript, CSS, and PHP. The PHP check needs `phpcs` and the [WordPress Coding Standards](https://github.com/WordPress/WordPress-Coding-Standards).

## Support

Please use the [support forum](https://wordpress.org/support/plugin/yuiamijp-hidden-blocks/) for questions, bug reports, and feature requests.

## License

[GPL-2.0-or-later](LICENSE)

## 日本語

ブロックに表示開始と表示終了の日時を付けて、その期間だけ表示するWordPressプラグインです。片方だけでも設定できます。

設定画面はありません。ブロックを選び、サイドバーの「表示スケジュール」で日時を指定します。

ページキャッシュを使っているサイトでは、キャッシュが切れるまで表示が変わりません。価格や締め切りのように、時刻どおりに消す必要があるものには使わないでください。また、サイト内検索では、隠したブロックの文章からも記事が見つかります。人に見られて困る内容は入れないでください。

管理画面の「プラグイン」の新規追加で「yuiami.jp Hidden Blocks」を検索すると、インストールできます。画面は日本語で使えます。

質問や不具合の報告は、[サポートフォーラム](https://wordpress.org/support/plugin/yuiamijp-hidden-blocks/)に書いてください。
