<?php
/**
 * 表示スケジュールの判定ロジック。
 *
 * WordPress関数に依存しない純粋関数のみを置く（スタンドアロンテスト対象）。
 * 現在日時とタイムゾーンは呼び出し側（yuiamijp-hidden-blocks.php）が
 * current_datetime() / wp_timezone() から渡す。
 *
 * @package Yuiamijp_Hidden_Blocks
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

/**
 * 属性の日時文字列をDateTimeImmutableに変換する。
 *
 * 形式は Y-m-d\TH:i:s 固定（エディタのDateTimePickerが出力する形式）。
 * 形式外の値はnullを返し、呼び出し側でその条件を無視する。壊れた値のせいで
 * 本来表示すべきコンテンツを消さないためのフェイルオープン。
 *
 * @param mixed        $value    属性値。
 * @param DateTimeZone $timezone サイトのタイムゾーン。
 * @return DateTimeImmutable|null 変換結果。形式外はnull。
 */
function yuiamijp_hidden_blocks_parse_datetime( $value, DateTimeZone $timezone ) {
	if ( ! is_string( $value ) || '' === $value ) {
		return null;
	}

	$parsed = DateTimeImmutable::createFromFormat( 'Y-m-d\TH:i:s', $value, $timezone );
	if ( false === $parsed ) {
		return null;
	}

	// 形式が合っていても月日時分秒が範囲外だとcreateFromFormatはfalseにならず、
	// ロールオーバーして実在する別日時を返してしまう(例: 2026-02-30T10:00:00 → 2026-03-02 10:00:00)。
	// 範囲外は警告・エラーとして記録されるため、getLastErrors()で弾く。壊れた値を
	// 意図しない実在日時として受理してしまうと、フェイルオープンの前提が崩れる。
	$errors = DateTimeImmutable::getLastErrors();
	if ( $errors && ( $errors['warning_count'] > 0 || $errors['error_count'] > 0 ) ) {
		return null;
	}

	return $parsed;
}

/**
 * ブロックを今隠すべきかを判定する。
 *
 * 境界の扱い: 開始日時ちょうどは表示、終了日時ちょうどは非表示（半開区間 [start, end)）。
 *
 * @param array             $attrs    ブロック属性。
 * @param DateTimeImmutable $now      現在日時。
 * @param DateTimeZone      $timezone サイトのタイムゾーン。
 * @return bool 隠すべきならtrue。
 */
function yuiamijp_hidden_blocks_is_hidden( array $attrs, DateTimeImmutable $now, DateTimeZone $timezone ) {
	$start = yuiamijp_hidden_blocks_parse_datetime( isset( $attrs['hiddenBlocksStart'] ) ? $attrs['hiddenBlocksStart'] : null, $timezone );
	if ( null !== $start && $now < $start ) {
		return true;
	}

	$end = yuiamijp_hidden_blocks_parse_datetime( isset( $attrs['hiddenBlocksEnd'] ) ? $attrs['hiddenBlocksEnd'] : null, $timezone );
	if ( null !== $end && $now >= $end ) {
		return true;
	}

	return false;
}
