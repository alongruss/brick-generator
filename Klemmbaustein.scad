echo(version=version());

// -------------------------------------------------------------------------------------------------------------------
/*
Customizable interlocking brick (Lego-like)

Original: "Customizable interlocking brick (lego-like) - OpenSCAD" by its original author on Printables
          https://www.printables.com/model/594467-customizable-interlocking-brick-lego-like-openscad
          licensed under CC BY-NC 4.0 (https://creativecommons.org/licenses/by-nc/4.0/)
Modified by Alon Gruss: text/numbers on all four sides, cut (engrave) or raised (emboss) mode,
          depth control, auto-fit of side text to the brick height, font/script selection,
          automatic Hebrew (RTL) handling.
This modified version is licensed under CC BY-NC 4.0 as well. Non-commercial use only.
*/

/* [Brick] */
// count of nubs in X
nubs_cnt_x = 4; // [1:1:16]
// count of nubs in Y
nubs_cnt_y = 2; // [1:1:16]
// height of brick in lego-units (1=plate, 3=normal height)
brick_height = 3; // [1:1:6]
// render nubs on top (top text needs this off)
nubs_on_top = true;
// increases the nub-diameter for 3D-printing reasons (i.e. 0.2)
nubs_diameter_mod = 0; // [0:0.05:0.5]
// walls at every (true) or every second (false) pipe inside the brick
strong_brick = false;
// keyring hole diameter (0 = no hole)
keyring_diameter = 0; // [0:0.5:5]

/* [Text - general] */
// font name as understood by OpenSCAD (fontconfig name)
text_font = "Liberation Sans:style=Bold";
// language code (i.e. "en", "de", "he")
text_language = "en";
// script of the text (auto = Hebrew detected per text)
text_script = "auto"; // [auto, latin, hebrew, arabic, cyrillic, greek]
// writing direction (auto = rtl for Hebrew texts, ltr otherwise)
text_direction = "auto"; // [auto, ltr, rtl]

/* [Top text] */
// text on top (only shown when nubs_on_top = false)
text_on_top = "";
text_size_top = 7; // [2:0.5:20]
// raised text or text cut into the top surface
top_text_mode = "emboss"; // [emboss, engrave]
// raised top text height: factor * lego-unit (1.6 mm)
text_extrusion_factor = 1.0; // [0.2:0.1:3]
// engrave depth of top text in mm (top wall is 1.0 mm)
top_engrave_depth = 0.6; // [0.2:0.1:1]
// top text offset in text-up/down-direction
text_offset_y = 1.5; // [-10:0.5:10]

/* [Side text / numbers] */
// cut into the wall (engrave) or raised from the wall (emboss)
side_text_mode = "engrave"; // [engrave, emboss]
// depth (engrave) or height (emboss) in mm. Side wall is 1.2 mm: 1.2 = cut through the wall (stencil)
side_text_depth = 0.6; // [0.2:0.1:1.2]
// vertical offset of side text from the middle of the wall in mm
side_text_offset_z = 0; // [-5:0.1:5]
// shrink side text automatically so it fits the brick height
side_text_auto_fit = true;
// text / number on the front side (Y = 0)
text_on_front = "12";
text_size_front = 6; // [1:0.5:20]
// text / number on the back side
text_on_back = "";
text_size_back = 6; // [1:0.5:20]
// text / number on the left end (X = 0)
text_on_left = "";
text_size_left = 5; // [1:0.5:20]
// text / number on the right end
text_on_right = "";
text_size_right = 5; // [1:0.5:20]

/* [Hidden] */
//Circle resolution
// $fa the minimum angle for a fragment. see https://en.wikibooks.org/wiki/OpenSCAD_User_Manual/Other_Language_Features#$fs
$fa = $preview ? 12 : 1;
// $fs the minimum size of a fragment. see https://en.wikibooks.org/wiki/OpenSCAD_User_Manual/Other_Language_Features#$fs
$fs = $preview ? 2 : 0.4;

lego_unit = 1.6;
grid_base = 8;
grid_offset = 0.2;
brick_wall = 1.2;        // side wall thickness
brick_wall_top = 1;      // top wall thickness
side_text_margin = 0.8;  // free space above/below side text when auto-fitting
eps = 0.01;

// true when the string contains Hebrew letters (U+0590..U+05FF)
function has_hebrew(s) = len([for (c = s) if (ord(c) >= 1424 && ord(c) <= 1535) c]) > 0;
// -------------------------------------------------------------------------------------------------------------------

/*
calling module with parameters
*/
brick(nubs_cnt_x, nubs_cnt_y, nubs_on_top, brick_height, text_on_top, text_size_top, text_on_front, text_size_front,text_on_back, text_size_back, text_language, text_offset_y, nubs_diameter_mod, keyring_diameter, strong_brick);

/*
module brick

- count of nubs in X // nubs_cnt_x = 10;
- count of nubs in Y // nubs_cnt_y = 1;
- boolean, if nubs should be rendered or not // nubs_on_top = false; // [true, false]
- height of brick in lego-units (1=plate, 3=normal height) // brick_height = 1; // [1,2,3,4,5,6]
- text on top / front / back surface - leave empty for no text
- text-sizes
- text_language (for accents etc.) // (use two letter code) // [i.e. "de", "fr", etc.]
- text offset in text-up/down-direction (top text) // text_offset_y = 0
- keyring-diameter // keyring_diameter = 1
- strong_brick // Boolean to add so much wall under the brick
Left/right side text, text modes and depths are taken from the global parameters above.
*/
module brick(nubs_cnt_x, nubs_cnt_y, nubs_on_top, brick_height, text_on_top, text_size_top, text_on_front, text_size_front, text_on_back, text_size_back, text_language, text_offset_y, nubs_diameter_mod, keyring_diameter, strong_brick) {

    nubs_height = lego_unit; // 1.6
    nubs_diameter = 3 * lego_unit+nubs_diameter_mod; // 4.8
    nubs_radius = nubs_diameter / 2;
    cylinder_diameter_outer = 6.51;
    cylinder_diameter_inner = 3 * lego_unit; // 4.8
    brick_baseheight = 6 * lego_unit; //9.6

    brick_height_crt = brick_baseheight / 3 * brick_height;
    brick_x_crt = (nubs_cnt_x * grid_base) - grid_offset;
    brick_y_crt = (nubs_cnt_y * grid_base) - grid_offset;
    nubs_offset_outer = (grid_base - grid_offset) / 2;

    // side texts: [face, text, size]
    side_texts = [
        ["front", text_on_front, text_size_front],
        ["back",  text_on_back,  text_size_back],
        ["left",  text_on_left,  text_size_left],
        ["right", text_on_right, text_size_right]
    ];
    show_top_text = text_on_top != "" && !nubs_on_top;

    difference() {
        union() {
            brick_body();
            // raised texts
            if (show_top_text && top_text_mode == "emboss") top_text(text_extrusion_factor * nubs_height, false);
            if (side_text_mode == "emboss")
                for (s = side_texts) if (s[1] != "") side_text(s[0], s[1], s[2], false);
        }
        // texts cut into the brick
        if (show_top_text && top_text_mode == "engrave") top_text(top_engrave_depth, true);
        if (side_text_mode == "engrave")
            for (s = side_texts) if (s[1] != "") side_text(s[0], s[1], s[2], true);
    }

    module text_2d(txt, size) {
        hebrew = has_hebrew(txt);
        text(txt, size=size, font=text_font, halign="center", valign="center",
             language = (hebrew && text_script == "auto") ? "he" : text_language,
             script = text_script != "auto" ? text_script : (hebrew ? "hebrew" : "latin"),
             direction = text_direction != "auto" ? text_direction : (hebrew ? "rtl" : "ltr"));
    }

    module top_text(depth, engrave) {
        color("green")
            translate([brick_x_crt/2, brick_y_crt/2 + text_offset_y, brick_height_crt + (engrave ? -depth : -eps)])
                linear_extrude(depth + (engrave ? 1 : eps))
                    text_2d(text_on_top, text_size_top);
    }

    // places a 2D text on a side face; the text is readable when looking at that face from outside.
    // engrave = true -> volume reaching side_text_depth into the wall, else raised by side_text_depth
    module side_text(face, txt, size, engrave) {
        through = engrave && side_text_depth >= brick_wall;
        depth = through ? brick_wall + 0.2 : side_text_depth;
        max_size = brick_height_crt - 2 * side_text_margin;
        size_crt = side_text_auto_fit ? min(size, max(max_size, 1)) : size;
        z = brick_height_crt / 2 + side_text_offset_z;
        // start of the extrusion, measured outwards from the face
        start = engrave ? -depth : -eps;
        // face center, outward normal and rotation that maps text-plane onto the face
        pos = face == "front" ? [brick_x_crt/2, 0, z]
            : face == "back"  ? [brick_x_crt/2, brick_y_crt, z]
            : face == "left"  ? [0, brick_y_crt/2, z]
            :                   [brick_x_crt, brick_y_crt/2, z];
        normal = face == "front" ? [0,-1,0] : face == "back" ? [0,1,0] : face == "left" ? [-1,0,0] : [1,0,0];
        rot_z  = face == "front" ? 0 : face == "back" ? 180 : face == "left" ? -90 : 90;
        // rotate([90,0,0]) turns the extrusion direction (+Z) into -Y (outward normal of the front face),
        // rotate([0,0,rot_z]) then turns it to the requested face.
        color("green")
            translate(pos + normal * start)
                rotate([0, 0, rot_z]) rotate([90, 0, 0])
                    linear_extrude(depth + eps)
                        text_2d(txt, size_crt);
    }

    module brick_body() {
    difference() { // for keyring-hole to get through whole brick
        color("red") {
            difference() {
                translate([0,0,0]) cube([brick_x_crt,brick_y_crt,brick_height_crt]);
                union() {
                    translate([brick_wall,brick_wall,0])
                        cube([brick_x_crt - (2*brick_wall),
                            brick_y_crt - (2*brick_wall),
                            brick_height_crt - brick_wall_top]);

                }
            }

            if (nubs_on_top) {
                for (x=[0:1:nubs_cnt_x - 1]) {
                    for (y=[0:1:nubs_cnt_y - 1]) {
                        translate([nubs_offset_outer + (x*grid_base),
                                    nubs_offset_outer + (y*grid_base),
                                    brick_height_crt]) {
                                        cylinder(h=nubs_height,r=nubs_radius);
                                    }
                    }
                }
            }

            if (nubs_cnt_x > 1 && nubs_cnt_y == 1) {
                cylinder_diameter_outer = 2 * lego_unit;
                y = nubs_cnt_y / 2;
                for (x=[1:1:nubs_cnt_x - 1]) {
                    translate([x*grid_base - grid_offset/2,y*grid_base - grid_offset/2,0]) {
                        cylinder(h=brick_height_crt-brick_wall, r=cylinder_diameter_outer/2);
                    }
                    if (x%2 == 0) {
                        translate([(x*grid_base - grid_offset/2) - brick_wall_top / 2,0,0]) {
                            cube([brick_wall_top,brick_y_crt,brick_height_crt]);
                        }
                    }
                }
            }
            else if (nubs_cnt_x == 1 && nubs_cnt_y > 1) {
                cylinder_diameter_outer = 2 * lego_unit;
                x = nubs_cnt_x / 2;
                for (y=[1:1:nubs_cnt_y - 1]) {
                    translate([x*grid_base - grid_offset/2,y*grid_base - grid_offset/2,0]) {
                        cylinder(h=brick_height_crt-brick_wall, r=cylinder_diameter_outer/2);
                    }
                    if (y%2 == 0) {
                        translate([0,(y*grid_base - grid_offset/2) - brick_wall_top / 2,0]) {
                            cube([brick_x_crt,brick_wall_top,brick_height_crt]);
                        }
                    }
                }
            }
            else if (nubs_cnt_x > 1 && nubs_cnt_y > 1) {
                for (x=[1:1:nubs_cnt_x - 1]) {
                    if ((strong_brick) || (x%2 == 0)) {
                        translate([x*grid_base - brick_wall/2, 0, 0]) {
                            difference() {
                                cube([brick_wall_top, brick_y_crt, brick_height_crt]);
                                for (y=[1:1:nubs_cnt_y - 1]) {
                                    translate([brick_wall_top/2,y*grid_base - grid_offset/2,0]) {
                                        cylinder(h=brick_height_crt-brick_wall, r=cylinder_diameter_inner/2);
                                    }
                                }
                            }
                        }
                    }
                    for (y=[1:1:nubs_cnt_y - 1]) {
                        translate([x*grid_base - grid_offset/2,y*grid_base - grid_offset/2,0]) {
                            difference() {
                                cylinder(h=brick_height_crt-brick_wall, r=cylinder_diameter_outer/2);
                                cylinder(h=brick_height_crt-brick_wall, r=cylinder_diameter_inner/2);
                            }
                        }
                    }
                }

            }
        }
        if(keyring_diameter > 0) {
            translate([brick_x_crt*0.85,brick_y_crt,brick_height_crt/2]) {
                rotate([90,0,45]) {
                    cylinder(brick_height_crt*brick_y_crt,keyring_diameter,keyring_diameter,center=true);
                }
            }
        }
    }
    }
}
