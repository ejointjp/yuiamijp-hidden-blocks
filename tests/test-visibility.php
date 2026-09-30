<?php
/**
 * yuiamijp_hidden_blocks_is_hidden() のテスト。
 *
 * @package Yuiamijp_Hidden_Blocks
 */

// phpcs:ignoreFile -- スタンドアロンテストのためWPCSの対象外とする。

require __DIR__ . '/bootstrap.php';
require YUIAMIJP_HIDDEN_BLOCKS_TEST_PLUGIN_DIR . 'includes/visibility.php';

echo "test-visibility\n";

$tz  = new DateTimeZone( 'Asia/Tokyo' );
$now = new DateTimeImmutable( '2026-08-30 12:00:00', $tz );

// 属性なし → 表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array(), $now, $tz ), 'no attrs -> visible' );

// 開始が未来 → 非表示。
hb_assert_same( true, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T12:00:01' ), $now, $tz ), 'start in future -> hidden' );

// 開始が現在ちょうど → 表示（境界は表示側に含める）。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T12:00:00' ), $now, $tz ), 'start exactly now -> visible' );

// 開始が過去 → 表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T11:59:59' ), $now, $tz ), 'start in past -> visible' );

// 終了が未来 → 表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => '2026-08-30T12:00:01' ), $now, $tz ), 'end in future -> visible' );

// 終了が現在ちょうど → 非表示（境界は非表示側に含める）。
hb_assert_same( true, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => '2026-08-30T12:00:00' ), $now, $tz ), 'end exactly now -> hidden' );

// 終了が過去 → 非表示。
hb_assert_same( true, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => '2026-08-30T11:59:59' ), $now, $tz ), 'end in past -> hidden' );

// 期間中 → 表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T00:00:00', 'hiddenBlocksEnd' => '2026-08-31T00:00:00' ), $now, $tz ), 'inside window -> visible' );

// 開始>終了の逆転指定 → 非表示（開始前かつ終了後になる時刻が存在する）。
hb_assert_same( true, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-09-01T00:00:00', 'hiddenBlocksEnd' => '2026-08-01T00:00:00' ), $now, $tz ), 'inverted window -> hidden' );

// 不正な文字列 → その条件を無視して表示（フェイルオープン）。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => 'banana' ), $now, $tz ), 'invalid start ignored' );
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => 'not-a-date' ), $now, $tz ), 'invalid end ignored' );

// 形式は合っているが範囲外（ロールオーバーで実在する別日時に化ける） → 無視して表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-13-45T99:99:99' ), $now, $tz ), 'out-of-range start ignored' );
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksEnd' => '2026-02-30T10:00:00' ), $now, $tz ), 'nonexistent end date ignored' );

// 形式違い（秒なし）も不正扱い → 無視して表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T12:00' ), $now, $tz ), 'seconds-less format ignored' );

// 文字列以外の型 → 無視して表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => 123 ), $now, $tz ), 'non-string ignored' );

// 空文字 → 無視して表示。
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '', 'hiddenBlocksEnd' => '' ), $now, $tz ), 'empty strings ignored' );

// タイムゾーン考慮: UTC正午 = 東京21:00。東京20:00開始は過去 → 表示。
$now_utc = new DateTimeImmutable( '2026-08-30 12:00:00', new DateTimeZone( 'UTC' ) );
hb_assert_same( false, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T20:00:00' ), $now_utc, $tz ), 'tz-aware: Tokyo 20:00 already past at UTC noon' );

// タイムゾーン考慮: 東京22:00開始は未来 → 非表示。
hb_assert_same( true, yuiamijp_hidden_blocks_is_hidden( array( 'hiddenBlocksStart' => '2026-08-30T22:00:00' ), $now_utc, $tz ), 'tz-aware: Tokyo 22:00 still future at UTC noon' );

hb_test_done();
