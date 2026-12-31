// Ajoute un écran virtuel fin (2 points par point) de 1440 × 900 et en fait l'écran principal. Reste ouvert.
#import <Cocoa/Cocoa.h>
#import <dlfcn.h>
#import <Metal/Metal.h>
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
int main(int argc, char **argv) { @autoreleasepool {
  setbuf(stdout, NULL);
  // Le vrai verre : la transparence, que les Mac de GitHub réduisent.
  NSWorkspace *w = NSWorkspace.sharedWorkspace; printf("transparence réduite : %d, contraste %d\n", w.accessibilityDisplayShouldReduceTransparency, w.accessibilityDisplayShouldIncreaseContrast);
  void *h = dlopen("/System/Library/Frameworks/ApplicationServices.framework/ApplicationServices", RTLD_NOW);
  void (*f)(Boolean) = dlsym(h, "_AXInterfaceSetReduceTransparencyEnabled"); printf("réglage trouvé : %d\n", f != NULL); if (f) f(0);
  [NSThread sleepForTimeInterval:1]; printf("transparence réduite, après : %d\n", w.accessibilityDisplayShouldReduceTransparency);
  id<MTLDevice> g = MTLCreateSystemDefaultDevice(); printf("puce graphique : %s\n", g ? g.name.UTF8String : "aucune");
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
  // Le fond d'écran, posé juste au-dessus du bureau.
  NSApplication *a = NSApplication.sharedApplication; a.activationPolicy = NSApplicationActivationPolicyAccessory;
  NSRect r = NSMakeRect(0, 0, 1440, 900); NSWindow *x = [[NSWindow alloc] initWithContentRect:r styleMask:NSWindowStyleMaskBorderless backing:NSBackingStoreBuffered defer:NO];
  NSImageView *v = [NSImageView imageViewWithImage:[[NSImage alloc] initWithContentsOfFile:@(argv[1])]]; v.imageScaling = NSImageScaleAxesIndependently; x.contentView = v;
  x.level = CGWindowLevelForKey(kCGDesktopIconWindowLevelKey) + 1; x.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorStationary | NSWindowCollectionBehaviorIgnoresCycle; x.ignoresMouseEvents = YES;
  [x setFrame:r display:YES]; [x orderFrontRegardless];
  [a run];
} }
