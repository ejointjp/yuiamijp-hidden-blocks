<?php
/**
 * スタンドアロンテスト用のassertヘルパー。
 *
 * 実行: php tests/test-<name>.php （各テストが先頭でこれをrequireする）
 * includes/visibility.php はWP非依存の素PHPなので、WordPressスタブは不要。
 *
 * @package Hidden_Blocks
 */

// phpcs:ignoreFile -- テスト補助ファイルのためWPCSの対象外とする。

define( 'HIDDEN_BLOCKS_TEST_PLUGIN_DIR', dirname( __DIR__ ) . '/' );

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
