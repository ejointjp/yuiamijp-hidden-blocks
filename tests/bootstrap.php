<?php
/**
 * スタンドアロンテスト用のassertヘルパー。
 *
 * 実行: php tests/test-<name>.php （各テストが先頭でこれをrequireする）
 * includes/visibility.php はWP非依存の素PHPなので、WordPressスタブは不要。
 *
 * @package Yuiamijp_Hidden_Blocks
 */

// phpcs:ignoreFile -- テスト補助ファイルのためWPCSの対象外とする。

// includes/ の各ファイルは直アクセス防止に `! defined( 'ABSPATH' )` で exit する。
// Plugin Check はこの単純な形しか防御と認めない（条件をANDで繋ぐと
// missing_direct_file_access_protection のERRORになる）ため、テスト用の定数を
// 条件に足すのではなく、ここでABSPATHを定義して読み込めるようにする。
define( 'ABSPATH', dirname( __DIR__ ) . '/' );
define( 'YUIAMIJP_HIDDEN_BLOCKS_TEST_PLUGIN_DIR', dirname( __DIR__ ) . '/' );

$GLOBALS['hb_test_failures'] = 0;
$GLOBALS['hb_test_count']    = 0;

function hb_assert( $cond, $label ) {
	$GLOBALS['hb_test_count']++;
	if ( $cond ) {
		echo "  ok: {$label}\n";
	} else {
		$GLOBALS['hb_test_failures']++;
		echo "  FAIL: {$label}\n";
	}
}

function hb_assert_same( $expected, $actual, $label ) {
	$GLOBALS['hb_test_count']++;
	if ( $expected === $actual ) {
		echo "  ok: {$label}\n";
	} else {
		$GLOBALS['hb_test_failures']++;
		echo "  FAIL: {$label}\n    expected: " . var_export( $expected, true ) . "\n    actual:   " . var_export( $actual, true ) . "\n";
	}
}

function hb_test_done() {
	$total = $GLOBALS['hb_test_count'];
	$fails = $GLOBALS['hb_test_failures'];
	echo $fails ? "RESULT: {$fails}/{$total} FAILED\n" : "RESULT: {$total} passed\n";
	exit( $fails ? 1 : 0 );
}
