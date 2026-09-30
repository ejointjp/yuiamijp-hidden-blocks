<?php
/**
 * yuiamijp_hidden_blocks_add_schedule_attributes() のテスト。
 *
 * @package Yuiamijp_Hidden_Blocks
 */

// phpcs:ignoreFile -- スタンドアロンテストのためWPCSの対象外とする。

require __DIR__ . '/bootstrap.php';
require YUIAMIJP_HIDDEN_BLOCKS_TEST_PLUGIN_DIR . 'includes/attributes.php';

echo "test-attributes\n";

$schema = array( 'type' => 'string' );

// 属性なしのブロック → 2つとも追加される。
$result = yuiamijp_hidden_blocks_add_schedule_attributes( array( 'name' => 'core/archives' ) );
hb_assert_same( $schema, $result['attributes']['hiddenBlocksStart'], 'no attributes -> start added' );
hb_assert_same( $schema, $result['attributes']['hiddenBlocksEnd'], 'no attributes -> end added' );
hb_assert_same( 'core/archives', $result['name'], 'other args preserved' );

// 既存の属性は残る。
$result = yuiamijp_hidden_blocks_add_schedule_attributes( array( 'attributes' => array( 'content' => array( 'type' => 'string', 'source' => 'html' ) ) ) );
hb_assert_same( array( 'type' => 'string', 'source' => 'html' ), $result['attributes']['content'], 'existing attribute preserved' );
hb_assert_same( $schema, $result['attributes']['hiddenBlocksStart'], 'start added alongside existing' );
hb_assert_same( $schema, $result['attributes']['hiddenBlocksEnd'], 'end added alongside existing' );

// 同名の属性が既にある場合は上書きしない。
$custom = array( 'type' => 'string', 'default' => '2026-01-01T00:00:00' );
$result = yuiamijp_hidden_blocks_add_schedule_attributes( array( 'attributes' => array( 'hiddenBlocksStart' => $custom ) ) );
hb_assert_same( $custom, $result['attributes']['hiddenBlocksStart'], 'existing same-name attribute not overwritten' );
hb_assert_same( $schema, $result['attributes']['hiddenBlocksEnd'], 'missing one still added' );

// attributes が配列でない → 配列にして追加する。
$result = yuiamijp_hidden_blocks_add_schedule_attributes( array( 'attributes' => null ) );
hb_assert_same( $schema, $result['attributes']['hiddenBlocksStart'], 'non-array attributes replaced' );

// $args 自体が配列でない → そのまま返す。
hb_assert_same( 'broken', yuiamijp_hidden_blocks_add_schedule_attributes( 'broken' ), 'non-array args returned as is' );

hb_test_done();
