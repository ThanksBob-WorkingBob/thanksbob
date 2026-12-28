// Ajoute un écran virtuel fin (2 points par point) de 1440 × 900 et en fait l'écran principal. Reste ouvert.
#import <Cocoa/Cocoa.h>
@interface CGVirtualDisplayMode : NSObject
- (instancetype)initWithWidth:(unsigned)w height:(unsigned)h refreshRate:(double)r;
@end
@interface CGVirtualDisplaySettings : NSObject
@property unsigned hiDPI; @property(retain) NSArray *modes;
@end
@interface CGVirtualDisplayDescriptor : NSObject
@property(retain) NSString *name; @property unsigned maxPixelsWide, maxPixelsHigh, productID, vendorID, serialNum; @property CGSize sizeInMillimeters; @property(retain) dispatch_queue_t queue;
@end
@interface CGVirtualDisplay : NSObject
- (instancetype)initWithDescriptor:(CGVirtualDisplayDescriptor *)d;
- (BOOL)applySettings:(CGVirtualDisplaySettings *)s;
@property(readonly) unsigned displayID;
@end
int main(void) { @autoreleasepool {
  setbuf(stdout, NULL);
  CGVirtualDisplayDescriptor *d = [NSClassFromString(@"CGVirtualDisplayDescriptor") new];
  d.name = @"Photo"; d.maxPixelsWide = 2880; d.maxPixelsHigh = 1800; d.sizeInMillimeters = CGSizeMake(302, 189); d.productID = 0x1234; d.vendorID = 0x3456; d.serialNum = 1; d.queue = dispatch_get_main_queue();
  CGVirtualDisplay *e = [[NSClassFromString(@"CGVirtualDisplay") alloc] initWithDescriptor:d];
  CGVirtualDisplaySettings *s = [NSClassFromString(@"CGVirtualDisplaySettings") new]; s.hiDPI = 1;
  s.modes = @[[[NSClassFromString(@"CGVirtualDisplayMode") alloc] initWithWidth:1440 height:900 refreshRate:60]];
  BOOL ok = e && [e applySettings:s]; unsigned n = e.displayID; printf("écran %u appliqué %d\n", n, ok); if (!ok || !n) return 1;
  [NSThread sleepForTimeInterval:2];
  CGDirectDisplayID t[8]; uint32_t k = 0; CGGetOnlineDisplayList(8, t, &k);
  CGDisplayConfigRef c; CGBeginDisplayConfiguration(&c); CGConfigureDisplayOrigin(c, n, 0, 0);
  for (uint32_t i = 0; i < k; i++) if (t[i] != n) CGConfigureDisplayOrigin(c, t[i], 1440, 0);
  printf("principal : %d\n", CGCompleteDisplayConfiguration(c, kCGConfigureForSession)); [NSThread sleepForTimeInterval:2];
  CGDisplayModeRef m = CGDisplayCopyDisplayMode(n); printf("%zu × %zu points, %zu pixels, principal %d\nPRÊT\n", CGDisplayModeGetWidth(m), CGDisplayModeGetHeight(m), CGDisplayModeGetPixelWidth(m), CGMainDisplayID() == n);
  [[NSRunLoop mainRunLoop] run];
} }
