<?php
/**
 * Plugin Name: Hidden Blocks
 * Plugin URI: https://github.com/ejointjp/hidden-blocks
 * Description: Show or hide any block on a schedule. No settings screen — just two fields on every block.
 * Version: 0.1.0
 * Requires at least: 6.6
 * Requires PHP: 7.4
 * Author: Takashi Fujisaki
 * License: GPLv2 or later
 * License URI: https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain: hidden-blocks
 *
 * @package Hidden_Blocks
 */

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

define( 'HIDDEN_BLOCKS_VERSION', '0.1.0' );
define( 'HIDDEN_BLOCKS_PLUGIN_DIR', plugin_dir_path( __FILE__ ) );
define( 'HIDDEN_BLOCKS_PLUGIN_URL', plugin_dir_url( __FILE__ ) );
