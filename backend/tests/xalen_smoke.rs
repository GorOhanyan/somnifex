use xalen_ephemeris::ephem::{Almanac, Body};
use xalen_ephemeris::time::JdUT1;

#[test]
fn j2000_sun_and_moon_match_reference() {
    let a = Almanac::default_vedic();
    let jd = JdUT1(2451545.0);
    let sun = a.geocentric_longitude_deg(Body::Sun, jd).unwrap();
    let moon = a.geocentric_longitude_deg(Body::Moon, jd).unwrap();
    let chiron = a.geocentric_longitude_deg(Body::Chiron, jd).unwrap();
    println!("sun {sun:.4} moon {moon:.4} chiron {chiron:.4}");
    assert!((sun - 280.37).abs() < 0.05, "sun {sun}");
    assert!((moon - 223.32).abs() < 0.2, "moon {moon}");
}
