// SPDX-License-Identifier: GPL-2.0-or-later
#include QMK_KEYBOARD_H
#include <string.h>
#include "via.h"
#include "raw_hid.h"
#include "eeprom.h"
const uint16_t PROGMEM keymaps[][MATRIX_ROWS][MATRIX_COLS] = {
  { {20,15,24,54,55,0}, {16904,12,4,18,45,0}, {29,27,6,25,51,0}, {224,227,226,30464,16684,225}, {19,28,21,26,9,0}, {11,22,17,23,14,0}, {5,13,16,7,10,0}, {57,231,230,8849,17192,42} },
  { {0,36,37,38,55,0}, {256,33,34,35,54,0}, {0,30,31,32,0,0}, {1,1,39,1,1,1}, {546,56,549,45,558,0}, {545,548,543,542,46,0}, {0,544,547,568,0,0}, {1,231,230,1,1,1} },
  { {0,53,52,564,0,0}, {1,47,559,550,566,0}, {0,48,560,551,567,0}, {0,0,0,1,0,1}, {0,0,0,0,0,0}, {0,52,49,56,0,0}, {0,0,562,568,0,0}, {0,1,1,1,1,1} },
  { {0,0,82,0,0,0}, {0,80,81,79,0,0}, {0,0,0,0,0,0}, {0,0,1,1,226,1}, {0,0,0,0,0,0}, {0,41,555,43,0,0}, {0,0,0,2582,0,0}, {0,32256,1,1,1,1} },
  { {1,1,1,1,1,0}, {1,1,1,1,1,0}, {1,1,1,1,1,0}, {0,0,0,1,1,1}, {1,1,1,1,1,0}, {1,1,1,1,1,0}, {1,1,1,1,1,0}, {1,1,1,1,1,1} },
  { {1,1,1,1,1,0}, {1,1,1,1,1,0}, {1,1,1,1,1,0}, {1,1,1,1,1,1}, {1,1,1,1,1,0}, {1,20608,210,209,1,0}, {1,1,213,212,1,0}, {1,1,1,1,1,1} },
  { {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1} },
  { {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1}, {1,1,1,1,1,1} }
};
// Byte 0: signature, 1: term, 2..5: OLED rows, 6..53: 8 triples, big endian.
_Static_assert(VIA_EEPROM_CUSTOM_CONFIG_ADDR==41,"check storage");
static uint8_t cfg[54];
static uint16_t inputs[8][3];
combo_t key_combos[8];
uint8_t studio_count;

uint16_t get_combo_term(uint16_t i, combo_t *c){return cfg[1];}
static uint16_t word_at(uint8_t i){return ((uint16_t)cfg[i]<<8)|cfg[i+1];}
static void load_config(void){
    eeprom_read_block(cfg,(void*)VIA_EEPROM_CUSTOM_CONFIG_ADDR,sizeof cfg);
    if(cfg[0]!=0x39 || cfg[1]<15 || cfg[1]>200){
        memset(cfg,0,sizeof cfg);
        cfg[0]=0x39; cfg[1]=55;
        for(uint8_t i=0;i<4;i++) cfg[i+2]=i+1;
    }
    studio_count=0;
    for(uint8_t i=6;i<54 && word_at(i);i+=6){
        inputs[studio_count][0]=word_at(i);
        inputs[studio_count][1]=word_at(i+2);
        key_combos[studio_count]=(combo_t){.keys=inputs[studio_count],.keycode=word_at(i+4)};
        studio_count++;
    }
}
void via_init_kb(void){
    if(!via_eeprom_is_valid()) eeprom_update_byte((uint8_t*)VIA_EEPROM_CUSTOM_CONFIG_ADDR,0);
    load_config();
}
bool via_command_kb(uint8_t *p,uint8_t n){
    if(n!=32 || p[0]!=0xF3 || p[1]!=0x39 || p[2]>3 || p[3]>2) return false;
    uint8_t offset=p[3]*18;
    if(p[2]==0){p[4]=0x4b;p[5]=0x53;
#ifdef OLED_ENABLE
        p[6]=1;
#else
        p[6]=2;
#endif
}
    if(p[2]==1) memcpy(p+4,cfg+offset,18);
    if(p[2]==2){
        if(!offset) eeprom_update_byte((uint8_t*)VIA_EEPROM_CUSTOM_CONFIG_ADDR,0);
        eeprom_update_block(p+4+(!offset),(uint8_t*)VIA_EEPROM_CUSTOM_CONFIG_ADDR+offset+(!offset),18-(!offset));
    }
    if(p[2]==3){
        eeprom_update_byte((uint8_t*)VIA_EEPROM_CUSTOM_CONFIG_ADDR,0x39);
        load_config();
    }
    raw_hid_send(p,n);
    return true;
}
layer_state_t layer_state_set_user(layer_state_t state){
    keyball_set_scroll_mode(get_highest_layer(state)==4);
    return state;
}
#ifdef OLED_ENABLE
static uint8_t last;
bool process_record_user(uint16_t code,keyrecord_t *r){
    if(r->event.pressed) last=code;
    return true;
}
void oledkit_render_info_user(void){
    for(uint8_t i=0;i<4;i++){
        oled_set_cursor(0,i);
        switch(cfg[i+2]){
          case 1: oled_write_P(PSTR("LAYER     "),false); oled_write_char('0'+get_highest_layer(layer_state),false);break;
          case 2: oled_write_P(PSTR("CPI       "),false);oled_write(get_u8_str(keyball_get_cpi()?keyball_get_cpi():5,' '),false);oled_write_P(PSTR("00"),false);break;
          case 3: oled_write_P(PSTR("MODE      "),false);oled_write_P(keyball_get_scroll_mode()?PSTR("SCROLL"):PSTR("CURSOR"),false);break;
          case 4: oled_write_P(PSTR("CAPS      "),false);oled_write_P(host_keyboard_led_state().caps_lock?PSTR("ON "):PSTR("OFF"),false);break;
          case 5: oled_write_P(PSTR("KEY ID    "),false);oled_write(get_u8_str(last,' '),false);break;
          case 6: oled_write_P(PSTR("KEYBALL  /  39"),false);break;
          default:break;
        }
        oled_advance_page(true);
    }
}
#endif
