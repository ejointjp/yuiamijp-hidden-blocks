#!/usr/bin/env bash
#
# 翻訳カタログ（.pot / .po / .mo / .json / .l10n.php）を再生成する。
#
# wp i18n make-json が探すJSONのファイル名は md5( プラグインルートからの相対パス )
# で決まる。enqueueしているのは build/index.js なので、.pot の参照を
# src/index.js から build/index.js に付け替えてから .po / .json を作る。
# 手で make-pot し直さないこと。
#
set -euo pipefail

cd "$(dirname "$0")/.."

SLUG="yuiamijp-hidden-blocks"
POT="languages/${SLUG}.pot"
TMP_POT="$(mktemp -t "${SLUG}.pot")"
TMP_PO="$(mktemp -t "${SLUG}.po")"
trap 'rm -f "$TMP_POT" "$TMP_PO"' EXIT

mkdir -p languages

echo "==> .pot を生成"
wp i18n make-pot . "$TMP_POT" --slug="$SLUG" --exclude=build,node_modules,docs,tests,languages

echo "==> JS の参照を src/index.js から build/index.js に付け替え"
sed -E 's|^#: src/index\.js(:[0-9]+)?$|#: build/index.js|' "$TMP_POT" |
	awk '!(($0 ~ /^#: /) && $0 == prev) { print } { prev = $0 }' >"$POT"

echo "==> 各 .po を .pot に追従"
for po in languages/"${SLUG}"-*.po; do
	[ -e "$po" ] || continue
	msgmerge --update --backup=none "$po" "$POT"
	msgattrib --no-obsolete "$po" -o "$TMP_PO" && cp "$TMP_PO" "$po"
done

echo "==> .mo を再ビルド"
for po in languages/"${SLUG}"-*.po; do
	[ -e "$po" ] || continue
	msgfmt --check --check-format --statistics -o "${po%.po}.mo" "$po"
done

echo "==> .json を再生成（--no-purge で .po から JS 文字列を消させない）"
rm -f languages/"${SLUG}"-*-*.json
wp i18n make-json languages/ --no-purge

echo "==> .l10n.php を再ビルド"
rm -f languages/"${SLUG}"-*.l10n.php
wp i18n make-php languages/

echo "==> 検証: JSON のファイル名が enqueue しているパスの md5 と一致するか"
php -r '
$slug = $argv[1];
$ng   = 0;
foreach ( glob( "languages/$slug-*-*.json" ) as $file ) {
	$data = json_decode( file_get_contents( $file ), true );
	$src  = isset( $data["source"] ) ? $data["source"] : "";
	$ok   = basename( $file ) === preg_replace( "/-[0-9a-f]{32}\.json$/", "-" . md5( $src ) . ".json", basename( $file ) );
	printf( "    [%s] %s (%s)\n", $ok ? "OK" : "NG", basename( $file ), $src );
	$ng += $ok ? 0 : 1;
}
if ( $ng ) {
	fwrite( STDERR, "JSON のファイル名が md5( 相対パス ) と一致しません\n" );
	exit( 1 );
}
' "$SLUG"

echo "==> 完了"
